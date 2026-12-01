from playwright.sync_api import sync_playwright
URL = "http://localhost:8765/"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1280, "height": 800})
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror " + str(e))); pg.on("console", lambda m: errs.append(m.type + " " + m.text) if m.type in ("error", "warning") else None)
    pg.goto(URL); pg.wait_for_timeout(2500)
    print("manifest link:", pg.evaluate("!!document.querySelector('link[rel=manifest]')"))
    print("sw:", pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.map(x => x.active && x.active.state))"))
    print("manifest:", pg.evaluate("fetch('manifest.webmanifest').then(r => r.json()).then(j => j.name + ' / icons ' + j.icons.length)"))
    icons = pg.evaluate("Promise.all(['assets/icons/icon-192.png','assets/icons/icon-512.png','assets/icons/icon-maskable-512.png','favicon.ico','assets/logo.svg','assets/social-preview.png'].map(u => fetch(u).then(r => u + ' ' + r.status)))")
    print(icons)
    pg.reload(); pg.wait_for_timeout(1500)
    print("controlled:", pg.evaluate("!!navigator.serviceWorker.controller"))
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_timeout(2500)
    print("offline title:", pg.title(), "| engines:", pg.evaluate("['engMAFFT','engFastTree','engIQTREE'].map(id => document.getElementById(id).className)"))
    ctx.set_offline(False)
    print("errors:", errs)
    b.close()
