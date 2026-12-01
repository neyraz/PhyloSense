"""2.1: ancestral residues 'changes' mode + left margin; IQ-TREE on several cores (model selection split, independent searches)."""
import json, pathlib, time
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html"
OUT = pathlib.Path("out"); res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    ctx.add_init_script("Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })")   # this server has 2 real cores
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e))); pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    res["hc"] = pg.evaluate("navigator.hardwareConcurrency"); res["core_options"] = pg.evaluate("[...document.querySelectorAll('#iqCores option')].map(o => o.value)")
    res["cores_info"] = pg.inner_text("#iqCoresInfo")
    pg.click("#homeExample"); pg.wait_for_timeout(300)
    # a smaller set so the IQ-TREE runs stay short: keep 14 sequences
    pg.evaluate("""() => { const P = window.__app.project; P.seqs = P.seqs.slice(0, 14); }""")
    pg.click(".tab[data-tab='aln']"); pg.select_option("#alnMethod", "fftns2"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=120000)
    pg.click(".tab[data-tab='tree']"); pg.click(".method[data-m='iqtree']")
    # 1) one core, model selection among 4 matrices, no bootstrap (reference)
    def build(cores, label, model_index=0):
        pg.select_option("#iqModel", index=model_index)
        pg.select_option("#iqBoot", "none")
        pg.select_option("#iqCores", str(cores))
        t = time.time(); pg.click("#btnBuild")
        pg.wait_for_function("() => /finished|bad|failed|Error/i.test(document.querySelector('#buildStatus').textContent)", timeout=900000)
        r = pg.evaluate("(() => { const r = window.__app.project.runs.slice(-1)[0]; return { model: r.model, lnl: r.lnl, ms: Math.round(r.ms), settings: r.settings, cmd: r.command, note: (r.report || '').split('\\n').slice(0, 18).join(' / ') }; })()")
        r["wall_s"] = round(time.time() - t, 1); r["status"] = pg.inner_text("#buildStatus")[:80]; res[label] = r
    res["model_option0"] = pg.evaluate("document.querySelector('#iqModel').options[0].value")
    build(1, "one_core")
    res["info_1"] = pg.inner_text("#iqCoresInfo")
    build(3, "three_searches")
    res["info_3"] = pg.inner_text("#iqCoresInfo")
    build(1, "one_search_fixed_model", 2)
    build(2, "two_searches_fixed_model", 2)
    res["workers_left"] = pg.evaluate("performance.getEntriesByType ? 'n/a' : ''")
    # ancestral residues on the last tree, both label modes
    pg.click(".tab[data-tab='aln']"); pg.fill("#motifQ", "SxxK"); pg.click("#motifFind"); pg.wait_for_timeout(300); pg.click(".tab[data-tab='tree']")
    pg.evaluate("document.getElementById('asrPop').open = true"); pg.wait_for_timeout(200)
    pg.select_option("#asrWhere", "motif:0"); pg.click("#asrRun")
    pg.wait_for_function("() => /^Done|Could not/.test(document.getElementById('asrStatus').textContent)", timeout=240000)
    res["asr_status"] = pg.inner_text("#asrStatus")
    res["labels_changes"] = pg.evaluate("document.querySelectorAll('#treeBox text.asr').length")
    res["first_label_x"] = pg.evaluate("Math.min(...[...document.querySelectorAll('#treeBox text.asr')].map(t => t.getBBox().x))")
    pg.select_option("#asrMode", "all"); pg.wait_for_timeout(400)
    res["labels_all"] = pg.evaluate("document.querySelectorAll('#treeBox text.asr').length")
    pg.select_option("#asrMode", "changes"); pg.wait_for_timeout(400)
    pg.evaluate("document.getElementById('asrPop').open = true"); pg.mouse.move(2, 2); pg.wait_for_timeout(600)
    pg.query_selector("#treeWrap").screenshot(path=str(OUT / "v21_asr2.png"))
    print(json.dumps(res, indent=1)); print("errors:", errs)
    b.close()
