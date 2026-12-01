import json, sys
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900})
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.accept())
    pg.goto(APP); pg.wait_for_timeout(500)
    # 1. UniProt reviewed search
    pg.click("#segFetch button[data-v='search']")
    pg.fill("#dbQuery", "gene:mrcA"); pg.select_option("#dbMax", "25"); pg.click("#btnSearch")
    pg.wait_for_function("() => !document.getElementById('hitsPanel').hidden || /fail|No matches/.test(document.getElementById('fetchStatus').textContent)", timeout=60000)
    print("UniProt:", pg.inner_text("#hitsTitle"), "| rows", pg.evaluate("() => document.querySelectorAll('#hitsBody tr').length"))
    pg.screenshot(path="out/db_1_uniprot_hits.png")
    pg.click("#hitsNone"); 
    for i in range(4): pg.check(f"#hitsBody input[data-h='{i}']")
    pg.click("#hitsAdd")
    pg.wait_for_function("() => /Added|Could not/.test(document.getElementById('fetchStatus').textContent)", timeout=60000)
    print("add:", pg.inner_text("#fetchStatus"))
    # 2. NCBI protein search
    pg.select_option("#dbWhere", "protein"); pg.fill("#dbQuery", "penicillin-binding protein 1A Myxococcus xanthus"); pg.click("#btnSearch")
    pg.wait_for_function("() => !document.getElementById('btnSearch').disabled && (!document.getElementById('hitsPanel').hidden || /fail|No matches/.test(document.getElementById('fetchStatus').textContent))", timeout=60000)
    pg.wait_for_timeout(500)
    print("NCBI:", pg.inner_text("#hitsTitle"), "|", pg.inner_text("#fetchStatus"))
    print(pg.evaluate("() => [...document.querySelectorAll('#hitsBody tr')].slice(0,3).map(t => t.innerText.replace(/\\s+/g,' '))"))
    pg.click("#hitsNone"); pg.check("#hitsBody input[data-h='0']"); pg.click("#hitsAdd")
    pg.wait_for_function("() => /Added|Could not/.test(document.getElementById('fetchStatus').textContent)", timeout=60000)
    print("add:", pg.inner_text("#fetchStatus"))
    # 3. the PBP example + taxonomy for all
    pg.click("#exPbp"); pg.wait_for_timeout(300)
    pg.click("#seqTax")
    pg.wait_for_function("() => /Found the taxonomy|No taxonomy|failed/.test(document.getElementById('toast').textContent)", timeout=180000)
    print("tax:", pg.inner_text("#toast"))
    meta = pg.evaluate("() => { const m = window.__app.project.meta; return { headers: m.headers, col: m.col, rows: m.rows.slice(0, 6).concat(m.rows.slice(-4)) }; }")
    print(json.dumps(meta, indent=0)[:2500])
    seqs = pg.evaluate("() => window.__app.project.seqs.map(s => [s.name, s.acc || '', s.taxid || ''])")
    print(seqs[:8])
    pg.screenshot(path="out/db_2_taxonomy.png", full_page=False)
    print("errors:", errs)
    b.close()
