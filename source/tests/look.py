import sys
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
theme = sys.argv[1] if len(sys.argv) > 1 else 'light'
O = "out/look_" + theme + "_"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, color_scheme=theme, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept("Bacteria") if d.type == "prompt" else d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    pg.click("#exPbp2"); pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc: pg.click("#seqMeta")
    fc.value.set_files("pbp_groups_test.csv"); pg.wait_for_timeout(400)
    pg.select_option("#seqMetaCol", "2"); pg.wait_for_timeout(300)
    pg.click(".tab[data-tab='aln']"); pg.select_option("#alnMethod", "fftns2"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=120000)
    pg.click(".tab[data-tab='tree']"); pg.click(".method[data-m='fasttree']"); pg.click("#btnBuild")
    pg.wait_for_function("() => /finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=120000)
    pg.wait_for_timeout(1500)
    pg.click("#vElegant"); pg.wait_for_timeout(900)
    pg.query_selector("#viewCard").screenshot(path=O + "1_elegant.png")
    pg.select_option("#vPalette", "vivid"); pg.wait_for_timeout(500)
    pg.check("#vNames"); pg.wait_for_timeout(600)
    pg.query_selector("#viewCard").screenshot(path=O + "2_vivid_names.png")
    pg.click("#segLayout button[data-v='circular']"); pg.wait_for_timeout(600)
    pg.query_selector("#viewCard").screenshot(path=O + "3_circular.png")
    pg.click("#segLayout button[data-v='unrooted']"); pg.wait_for_timeout(600)
    pg.query_selector("#viewCard").screenshot(path=O + "4_unrooted.png")
    pg.click("#vClassic"); pg.wait_for_timeout(600)
    pg.click("#segCurve button[data-v='curved']"); pg.click("#segFill button[data-v='wedge']"); pg.wait_for_timeout(600)
    pg.query_selector("#viewCard").screenshot(path=O + "5_rect_curved.png")
    # undo the clade colouring, then remove
    pg.click("#vCladeClear"); pg.wait_for_timeout(500)
    n_col = pg.evaluate("() => window.__app.project.runs.slice(-1)[0].tree && JSON.stringify(window.__app.project.runs.slice(-1)[0].tree).includes('\"color\"')")
    pg.click("#vUndo"); pg.wait_for_timeout(500)
    n_col2 = pg.evaluate("() => JSON.stringify(window.__app.project.runs.slice(-1)[0].tree).includes('\"color\"')")
    root = pg.evaluate("() => window.__app.project.runs.slice(-1)[0].rootName")
    print("colours after clear:", n_col, "after undo:", n_col2, "root:", root)
    print("errors:", errs)
    b.close()
