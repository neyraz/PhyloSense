#!/usr/bin/env python3
"""More app tests in headless Chrome: DNA, codon-aware alignment, fetching,
pre-aligned input, colouring from a table, and a 300-sequence data set."""
import json, pathlib, sys, time
from playwright.sync_api import sync_playwright

APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
OUT = pathlib.Path("/home/claude/treeapp/tests/out"); OUT.mkdir(exist_ok=True)
T = pathlib.Path("/home/claude/testdata")
res = {}

def wait(page, sel, pattern, timeout_s):
    page.wait_for_function(f"() => /{pattern}/.test(document.querySelector('{sel}').textContent)", timeout=timeout_s * 1000, polling=300)

def fresh(ctx, errors):
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())
    page.goto(APP)
    page.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    return page

def paste(page, text):
    page.fill("#pasteBox", text); page.click("#btnPaste")

def align(page, method="auto", timeout=600):
    page.click(".tab[data-tab='aln']"); page.select_option("#alnMethod", method)
    page.click("#btnAlign"); wait(page, "#alnStatus", "Aligned|bad|Stopped", timeout)
    return page.inner_text("#alnStatus")

def build(page, m, setup=None, timeout=900):
    page.click(".tab[data-tab='tree']"); page.click(f".method[data-m='{m}']")
    if setup: setup(page)
    t0 = time.time(); page.click("#btnBuild"); wait(page, "#buildStatus", "finished|bad|Stopped", timeout)
    return page.inner_text("#buildStatus"), round(time.time() - t0, 1)

which = sys.argv[1].split(",") if len(sys.argv) > 1 else ["dna", "coding", "fetch", "prealigned", "meta", "big"]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    errors = []

    if "dna" in which:
        page = fresh(ctx, errors)
        page.click("#exDna")
        res["dna_type"] = page.eval_on_selector("#seqType", "e => e.value")
        res["dna_align"] = align(page)
        res["dna_nj_options"] = page.eval_on_selector_all("#njModel option", "o => o.map(x => x.textContent)")
        res["dna_nj"] = build(page, "nj")
        res["dna_fasttree"] = build(page, "fasttree")
        res["dna_iqtree_mfp"] = build(page, "iqtree", lambda pg: pg.select_option("#iqModel", "MFP"))
        res["dna_runs"] = page.inner_text("#runsBody")
        page.close()

    if "coding" in which:
        page = fresh(ctx, errors)
        paste(page, (T / "cds10.fasta").read_text())
        res["coding_type_detected"] = page.eval_on_selector("#seqType", "e => e.value")
        res["coding_align"] = align(page)
        rows = page.evaluate("() => __app.project.alignment.rows")
        # translate the codon alignment and compare with native MAFFT on the proteins
        code = {}; b = 'TCAG'; aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'; i = 0
        for x in b:
            for y in b:
                for z in b:
                    code[x + y + z] = aa[i]; i += 1
        tr = ["".join('-' if r[k:k+3] == '---' else code[r[k:k+3]] for k in range(0, len(r), 3)) for r in rows]
        native = [blk.split("\n", 1)[1].replace("\n", "").upper() for blk in (T / "cds10_prot.aln").read_text().split(">")[1:]]
        res["coding_translation_equals_protein_alignment"] = tr == native
        res["coding_columns"] = [len(rows[0]), len(native[0]) * 3]
        res["coding_trim_info"] = page.inner_text("#trimInfo")
        res["coding_fasttree"] = build(page, "fasttree")
        page.close()

    if "fetch" in which:
        page = fresh(ctx, errors)
        page.fill("#accBox", "P02918, Q1D9N4\nWP_001336003.1")
        page.click("#btnFetch"); wait(page, "#fetchStatus", "Fetched|Could not", 60)
        res["fetch_status"] = page.inner_text("#fetchStatus")
        res["fetch_names"] = page.evaluate("() => __app.project.seqs.map(s => s.name)")
        page.close()

    if "prealigned" in which:
        page = fresh(ctx, errors)
        paste(page, open("/home/claude/mafft-test/native.aPBP.auto.fasta").read())
        page.click(".tab[data-tab='aln']")
        res["prealigned_button_visible"] = page.is_visible("#btnUseAsIs")
        page.click("#btnUseAsIs")
        res["prealigned_status"] = page.inner_text("#alnStatus")
        res["prealigned_nj"] = build(page, "nj", lambda pg: pg.select_option("#njBoot", "0"))
        page.close()

    if "meta" in which:
        page = fresh(ctx, errors)
        page.click("#exPbp"); align(page, "fftns2")
        build(page, "nj", lambda pg: pg.select_option("#njBoot", "0"))
        with page.expect_file_chooser() as fc:
            page.click("#vMeta")
        fc.value.set_files(str(T / "pbp_metadata.csv"))
        page.wait_for_timeout(500)
        res["meta_columns"] = page.eval_on_selector_all("#metaCol option", "o => o.map(x => x.textContent)")
        page.select_option("#metaCol", "2"); page.wait_for_timeout(300)
        res["meta_legend_items"] = page.evaluate("() => [...document.querySelectorAll('#treeBox svg text')].filter(t => ['Myxococcota','Bacillota','Neisseria','Rickettsia','Gammaproteobacteria','Other'].includes(t.textContent)).map(t => t.textContent)")
        page.click("#segLayout button[data-v='circular']"); page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "7_meta_circular.png"), full_page=False)
        page.click("#segLayout button[data-v='rect']"); page.wait_for_timeout(300)
        page.evaluate("() => document.getElementById('viewCard').scrollIntoView()")
        page.screenshot(path=str(OUT / "8_meta_rect.png"), full_page=False)
        page.close()

    if "big" in which:
        page = fresh(ctx, errors)
        paste(page, (T / "aPBP_300.fasta").read_text())
        t0 = time.time(); res["big_align"] = align(page, "auto", 900); res["big_align_s"] = round(time.time() - t0, 1)
        page.evaluate("() => document.getElementById('alnScroll').scrollTop = 2000")
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "9_big_alignment.png"), full_page=False)
        res["big_nj"] = build(page, "nj", lambda pg: pg.select_option("#njBoot", "0"))
        t0 = time.time(); page.click("#segLayout button[data-v='circular']"); page.wait_for_timeout(100); res["big_circular_render_s"] = round(time.time() - t0, 2)
        res["big_fasttree"] = build(page, "fasttree", timeout=1200)
        page.screenshot(path=str(OUT / "10_big_tree.png"), full_page=False)
        page.close()

    res["errors"] = errors[:20]
    browser.close()
print(json.dumps(res, indent=1))
