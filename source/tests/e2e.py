#!/usr/bin/env python3
"""End-to-end test of the app in headless Chrome, opened from file:// like a
double-clicked download. Steps: example data -> MAFFT -> trimming -> NJ, FastTree,
IQ-TREE -> viewer actions -> exports -> save project -> reopen project."""
import json, pathlib, sys, time
from playwright.sync_api import sync_playwright

APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
OUT = pathlib.Path("/home/claude/treeapp/tests/out"); OUT.mkdir(exist_ok=True)
NATIVE_ALN = "/home/claude/mafft-test/native.aPBP.auto.fasta"
results = {}

def wait_status(page, sel, pattern, timeout_s):
    page.wait_for_function(f"() => /{pattern}/.test(document.querySelector('{sel}').textContent)", timeout=timeout_s * 1000, polling=300)

def shot(page, name):
    page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    t0 = time.time(); page.goto(APP)
    page.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    results["load_s"] = round(time.time() - t0, 2)

    # 1. sequences
    page.click("#exPbp")
    results["seq_summary"] = page.inner_text("#seqSummary")
    results["seq_type"] = page.eval_on_selector("#seqType", "e => e.value")
    page.fill("#seqBody tr:nth-child(1) input.nm", "E. coli PBP1a (mrcA)")
    page.dispatch_event("#seqBody tr:nth-child(1) input.nm", "change")
    shot(page, "1_sequences")

    # 2. alignment
    page.click("#goAlign")
    page.click("#btnAlign")
    wait_status(page, "#alnStatus", "Aligned|bad|Stopped", 300)
    results["aln_status"] = page.inner_text("#alnStatus")
    rows = page.evaluate("() => __app.project.alignment.rows")
    native = [b.split("\n", 1)[1].replace("\n", "") for b in open(NATIVE_ALN).read().split(">")[1:]]
    results["aln_identical_to_native"] = [r.lower() for r in rows] == [r.lower() for r in native]
    results["trim_info"] = page.inner_text("#trimInfo")
    page.mouse.click(*[v for v in page.eval_on_selector("#overview", "e => { const r = e.getBoundingClientRect(); return [r.left + r.width * 0.5, r.top + 40]; }")])
    page.wait_for_timeout(300)
    shot(page, "2_alignment")

    # 3. trees
    page.click("#goTree")
    for m, extra in [("nj", None), ("fasttree", None), ("iqtree", "LG+G4")]:
        page.click(f".method[data-m='{m}']")
        if extra:
            page.select_option("#iqModel", extra)
        page.click("#btnBuild")
        if m == "iqtree":            # look at the live progress panel during the run
            page.wait_for_timeout(45000)
            results["iq_live_stages"] = page.inner_text("#liveStages")
            results["iq_live_info"] = page.inner_text("#liveInfo")
            results["iq_step"] = page.inner_text(".step[data-tab='tree'] small")
            page.evaluate("() => document.getElementById('buildCard').scrollIntoView()")
            page.screenshot(path=str(OUT / "iq_live.png"))
        wait_status(page, "#buildStatus", "finished|bad|Stopped", 900)
        results[f"build_{m}"] = page.inner_text("#buildStatus")
    results["runs_table"] = page.inner_text("#runsBody")
    shot(page, "3_tree_rect")

    # viewer actions
    page.click("#segLayout button[data-v='circular']"); page.wait_for_timeout(300); shot(page, "4_tree_circular")
    page.click("#segLayout button[data-v='rect']")
    # click on an internal node -> menu -> collapse
    hits = page.query_selector_all("#treeBox circle.hit")
    hits[5].click(); page.wait_for_timeout(200)
    results["menu_items"] = page.inner_text("#menu")
    page.click("#menu button:has-text('Collapse clade')")
    # click a tip name -> root on it
    page.query_selector_all("#treeBox text.tip")[3].click(); page.wait_for_timeout(200)
    page.click("#menu button:has-text('Root on this sequence')")
    # colour a clade
    page.query_selector_all("#treeBox circle.hit")[2].click(); page.wait_for_timeout(200)
    page.click("#menu .sw i >> nth=1")
    page.fill("#vSearch", "xanth"); page.wait_for_timeout(200)
    shot(page, "5_tree_edited")
    page.click("#vUndo"); page.wait_for_timeout(200)
    results["undo_enabled_after"] = page.is_enabled("#vUndo")

    # exports
    for btn, name in [("#exSVG", "svg"), ("#exPNG", "png"), ("#exNewick", "nwk")]:
        with page.expect_download() as d:
            page.click(btn)
        f = d.value; path = OUT / ("export." + name); f.save_as(path)
        results[f"export_{name}_bytes"] = path.stat().st_size
    page.evaluate("window.showSaveFilePicker = undefined")   # no system file dialog in automated tests: the download fallback
    with page.expect_download() as d:
        page.click("#btnSave"); page.click("#menu [data-kind=phylosense]")   # 2.2: the first Save asks for the kind of file
    proj = OUT / "project.phylosense"; d.value.save_as(proj)
    results["project_bytes"] = proj.stat().st_size

    # reopen the project in a fresh page
    page2 = ctx.new_page()
    page2.on("pageerror", lambda e: errors.append(f"page2 error: {e}"))
    page2.goto(APP)
    page2.wait_for_function("() => document.getElementById('engMAFFT').classList.contains('ok')", timeout=60000)
    page2.evaluate("window.showOpenFilePicker = undefined")
    with page2.expect_file_chooser() as fc:
        page2.click("#btnOpen")
    fc.value.set_files(str(proj))
    page2.wait_for_timeout(800)
    results["reopened_runs"] = page2.evaluate("() => __app.project.runs.length")
    results["reopened_first_name"] = page2.evaluate("() => __app.project.seqs[0].name")
    results["reopened_tree_svg"] = page2.evaluate("() => !!document.querySelector('#treeBox svg')")
    shot(page2, "6_reopened")
    results["console"] = errors[:15]
    browser.close()
print(json.dumps(results, indent=1))
