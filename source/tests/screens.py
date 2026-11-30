"""Screenshots for the GitHub README (needs internet for the search and taxonomy steps)."""
import pathlib
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html"
OUT = pathlib.Path("/home/claude/treeapp/github/assets/screenshots")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=1.5, color_scheme="light")
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    pg.add_style_tag(content="header.topbar{position:static !important}")   # no sticky bar in element screenshots
    pg.click("#exPbp"); pg.wait_for_timeout(300)
    pg.click("#seqTax")
    pg.wait_for_function("() => /Found the taxonomy|No taxonomy|failed/.test(document.getElementById('toast').textContent)", timeout=180000)
    pg.wait_for_timeout(6500)                                   # let the message fade
    pg.click("#segFetch button[data-v='search']"); pg.fill("#dbQuery", "gene:mrcA"); pg.select_option("#dbMax", "25"); pg.click("#btnSearch")
    pg.wait_for_function("() => !document.getElementById('btnSearch').disabled && !document.getElementById('hitsPanel').hidden", timeout=60000)
    pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / "sequences.png"), clip={"x": 0, "y": 0, "width": 1400, "height": 900})
    pg.click("#hitsClose")
    # alignment
    pg.click(".tab[data-tab='aln']"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=180000)
    pg.select_option("#alnScheme", "chemistry"); pg.fill("#motifQ", "SxxK"); pg.click("#motifFind"); pg.wait_for_timeout(600)
    pg.query_selector("#alnCard").screenshot(path=str(OUT / "alignment.png"))
    # tree: FastTree, then the classic and the elegant looks
    pg.click(".tab[data-tab='tree']"); pg.click(".method[data-m='fasttree']"); pg.click("#btnBuild")
    pg.wait_for_function("() => /finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=180000)
    pg.wait_for_timeout(1800)
    pg.select_option("#metaCol", label="Class"); pg.wait_for_timeout(300)
    pg.click("#vCladeGroups"); pg.wait_for_timeout(600)
    pg.click("#colsPop summary"); pg.check("#colsBody input[data-key='meta:Phylum']"); pg.check("#colsBody input[data-key='meta:Class']"); pg.click("#vSearch"); pg.wait_for_timeout(500)
    pg.click("#segCurve button[data-v='curved']"); pg.wait_for_timeout(700)
    pg.mouse.move(2, 2); pg.wait_for_timeout(3200)            # no hover highlight, and the message has gone
    pg.query_selector("#treeWrap").screenshot(path=str(OUT / "tree-rect.png"))
    pg.click("#vElegant"); pg.mouse.move(2, 2); pg.wait_for_timeout(1500)
    pg.evaluate("document.getElementById('minimap').hidden = true")
    pg.query_selector("#treeWrap").screenshot(path=str(OUT / "tree-elegant.png"))
    print("errors:", errs)
    b.close()
