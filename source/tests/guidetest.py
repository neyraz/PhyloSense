from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for theme in ["light", "dark"]:
        pg = b.new_page(viewport={"width": 1366, "height": 900}, color_scheme=theme); errs = []
        pg.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(APP); pg.wait_for_timeout(600)
        pg.click("#btnGuide"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"out/guide_{theme}_1.png")
        pg.click("#guideToc a[data-guide='g-branch-support']"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"out/guide_{theme}_2.png")
        pg.fill("#guideFind", "outgroup"); pg.press("#guideFind", "Enter"); pg.press("#guideFind", "Enter"); pg.wait_for_timeout(200)
        print(theme, "marks:", pg.evaluate("document.querySelectorAll('mark.gfind').length"), "toc:", pg.evaluate("document.querySelectorAll('#guideToc a').length"), "on:", pg.evaluate("(document.querySelector('#guideToc a.on')||{}).textContent"))
        pg.click("#guideClose"); pg.wait_for_timeout(100)
        pg.click("button.help[data-guide='g-ways-to-add-sequences']"); pg.wait_for_timeout(300)
        print(theme, "help link open:", pg.evaluate("document.getElementById('guideDlg').open"), "on:", pg.evaluate("(document.querySelector('#guideToc a.on')||{}).textContent"))
        print("errors:", errs)
        pg.close()
    b.close()
