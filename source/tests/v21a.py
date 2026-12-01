"""2.1: sessions (.phylosense), autosave and recent sessions, tree import, protein domains, ancestral residues."""
import json, gzip, pathlib
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html"
OUT = pathlib.Path("out"); res = {}
NEXUS = """#NEXUS
begin taxa; dimensions ntax=4; taxlabels A B C D; end;
begin trees;
  translate 1 Escherichia_coli, 2 'Bacillus subtilis', 3 Myxococcus_xanthus, 4 Pseudomonas_aeruginosa;
  tree tree1 = [&R] ((1:0.1,4:0.2)95:0.05,(2:0.3,3:0.4)80:0.1);
end;
"""
NWK = "((Escherichia_coli:0.1,Pseudomonas_aeruginosa:0.2):0.05,(Bacillus_subtilis:0.3,Myxococcus_xanthus:0.4):0.1);\n((A:1,B:1):1,C:2);\n"
(OUT / "t.nex").write_text(NEXUS); (OUT / "t.nwk").write_text(NWK)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e))); pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    # 1. example, align, FastTree
    pg.click("#homeExample"); pg.wait_for_timeout(300)
    pg.click(".tab[data-tab='aln']"); pg.select_option("#alnMethod", "fftns2"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=120000)
    pg.fill("#motifQ", "SxxK"); pg.click("#motifFind"); pg.wait_for_timeout(300)
    pg.click(".tab[data-tab='tree']"); pg.click(".method[data-m='fasttree']"); pg.click("#btnBuild")
    pg.wait_for_function("() => /finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=120000)
    pg.wait_for_timeout(800)
    # 2. protein domains (UniParc, needs internet)
    import time as _t; _t0 = _t.time()
    pg.click("#vDomains")
    pg.wait_for_function("() => /Found \\d+ of|failed/.test(document.getElementById('toast').textContent)", timeout=120000)
    res["domains_seconds"] = round(_t.time() - _t0, 1)
    res["domains_toast"] = pg.inner_text("#toast")
    pg.wait_for_timeout(500)
    res["domain_rects"] = pg.evaluate("document.querySelectorAll('#treeBox rect.cell title').length")
    res["domain_legend"] = pg.evaluate("[...document.querySelectorAll('#treeBox text')].some(t => /Protein domains \\(Pfam\\)/.test(t.textContent))")
    pg.mouse.move(2, 2); pg.wait_for_timeout(2600)
    pg.query_selector("#treeWrap").screenshot(path=str(OUT / "v21_domains.png"))
    # 3. ancestral residues at SxxK
    pg.evaluate("document.getElementById('asrPop').open = true"); pg.wait_for_timeout(200)
    pg.select_option("#asrWhere", "motif:0"); pg.click("#asrRun")
    pg.wait_for_function("() => /^Done|Could not/.test(document.getElementById('asrStatus').textContent)", timeout=240000)
    res["asr_status"] = pg.inner_text("#asrStatus")
    res["asr_labels"] = pg.evaluate("[...document.querySelectorAll('#treeBox text.asr')].slice(0, 6).map(t => t.textContent)")
    res["asr_count"] = pg.evaluate("document.querySelectorAll('#treeBox text.asr').length")
    with pg.expect_download() as dl: pg.click("#asrCsv")
    csv = pathlib.Path(dl.value.path()).read_text(); res["asr_csv_lines"] = len(csv.strip().split("\n")); res["asr_csv_head"] = csv.split("\n")[0][:120]
    pg.click("#vSearch"); pg.mouse.move(2, 2); pg.wait_for_timeout(500)
    # reroot and check the labels survive
    n_before = res["asr_count"]
    pg.evaluate("""() => { const r = window.__app.project.runs.slice(-1)[0]; }""")
    pg.click("#vMidpoint"); pg.wait_for_timeout(800)
    res["asr_after_midpoint"] = pg.evaluate("document.querySelectorAll('#treeBox text.asr').length")
    pg.query_selector("#treeWrap").screenshot(path=str(OUT / "v21_asr.png"))
    # 4. session file (download fallback) and reopening it
    pg.evaluate("window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined")
    pg.fill("#projectName", "PBP test"); pg.press("#projectName", "Enter")
    with pg.expect_download() as dl: pg.click("#btnSave"); pg.click("#menu [data-kind=phylosense]")   # 2.2: the first Save asks for the kind of file
    path = pathlib.Path(dl.value.path()); raw = path.read_bytes()
    res["session_name"] = dl.value.suggested_filename; res["session_gzip"] = raw[:2] == b"\x1f\x8b"; res["session_kb"] = round(len(raw) / 1024)
    obj = json.loads(gzip.decompress(raw)); res["session_format"] = obj.get("format"); res["session_has_asr"] = bool(obj["runs"][-1].get("asr")); res["session_has_domains"] = bool(obj.get("domains"))
    pg.click("#btnNew"); pg.wait_for_timeout(400)
    res["after_new"] = pg.evaluate("window.__app.project.seqs.length")
    with pg.expect_file_chooser() as fc: pg.click("#btnOpen")
    fc.value.set_files(str(path)); pg.wait_for_timeout(1200)
    res["reopened"] = pg.evaluate("[window.__app.project.name, window.__app.project.seqs.length, window.__app.project.runs.length, !!window.__app.project.domains]")
    # 5. autosave + reload -> recent sessions
    pg.wait_for_timeout(3500)
    pg.reload(); pg.wait_for_timeout(2000)
    res["recent_after_reload"] = pg.inner_text("#homeRecent").replace("\n", " | ")[:300]
    pg.click("#homeRecent [data-ropen]"); pg.wait_for_timeout(1500)
    res["restored"] = pg.evaluate("[window.__app.project.name, window.__app.project.seqs.length, window.__app.project.runs.length]")
    # 6. tree files: Nexus with translate, Newick with two trees
    for f in ["t.nex", "t.nwk"]:
        with pg.expect_file_chooser() as fc: pg.click("#treeOpenFile")
        fc.value.set_files(str(OUT / f)); pg.wait_for_timeout(800)
    res["imported_runs"] = pg.evaluate("window.__app.project.runs.filter(r => r.imported).map(r => [r.label, r.input.n, r.support])")
    pg.click(".tcard[data-id] >> text=Imported: tree1"); pg.wait_for_timeout(600)
    res["nexus_tips"] = pg.evaluate("[...document.querySelectorAll('#treeBox text.tip')].map(t => t.textContent)")
    print(json.dumps(res, indent=1)); print("errors:", errs)
    b.close()
