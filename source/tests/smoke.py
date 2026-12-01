import json, sys, time
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
theme = sys.argv[1] if len(sys.argv) > 1 else 'light'
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, color_scheme=theme)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    pg.screenshot(path=f"out/s_{theme}_0_empty.png")
    pg.click("#exPbp2"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"out/s_{theme}_1_seqs.png", full_page=True)
    pg.click(".tab[data-tab='aln']"); pg.wait_for_timeout(200)
    pg.screenshot(path=f"out/s_{theme}_2_alnempty.png")
    pg.select_option("#alnMethod", "fftns2"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=120000)
    pg.fill("#motifQ", "SxxK"); pg.click("#motifFind"); pg.wait_for_timeout(300)
    out['motif'] = pg.inner_text("#motifInfo")
    pg.select_option("#alnRef", index=1); pg.wait_for_timeout(200)
    box = pg.query_selector("#alnScroll").bounding_box(); pg.mouse.move(box["x"] + 400, box["y"] + 120); pg.wait_for_timeout(200)
    out['alntip'] = pg.inner_text("#alnTip") if pg.is_visible("#alnTip") else None
    pg.screenshot(path=f"out/s_{theme}_3_aln.png", full_page=True)
    pg.click(".tab[data-tab='tree']"); pg.wait_for_timeout(200)
    pg.click(".method[data-m='fasttree']"); pg.click("#btnBuild")
    pg.wait_for_timeout(1200); pg.screenshot(path=f"out/s_{theme}_4_running.png")
    pg.wait_for_function("() => /finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=120000)
    pg.wait_for_timeout(1500)
    out['steps'] = [pg.inner_text(f".step[data-tab='{t}'] small") for t in ('seqs', 'aln', 'tree')]
    pg.screenshot(path=f"out/s_{theme}_5_tree.png", full_page=True)
    errs and print(errs)
    out['errors'] = errs
    b.close()
print(json.dumps(out, indent=1))
