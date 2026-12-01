import json, sys
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
theme = sys.argv[1] if len(sys.argv) > 1 else 'light'
O = "out/f_" + theme + "_"
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, color_scheme=theme, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    names = iter(["Rickettsia", "My style", "x", "y"])
    pg.on("dialog", lambda d: d.accept(next(names)) if d.type == "prompt" else d.accept())
    pg.goto(APP)
    pg.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    pg.click("#exPbp2"); pg.wait_for_timeout(300)
    # groups table from the sequences page
    with pg.expect_file_chooser() as fc: pg.click("#seqMeta")
    fc.value.set_files("pbp_groups_test.csv"); pg.wait_for_timeout(400)
    pg.select_option("#seqMetaCol", "2"); pg.wait_for_timeout(300)
    pg.screenshot(path=O + "1_seqs_groups.png")
    pg.click(".tab[data-tab='aln']"); pg.select_option("#alnMethod", "fftns2"); pg.click("#btnAlign")
    pg.wait_for_function("() => /Aligned|bad/.test(document.querySelector('#alnStatus').textContent)", timeout=120000)
    for m in ["SxxK", "SxN", "K[TS]G"]:
        pg.fill("#motifQ", m); pg.click("#motifFind"); pg.wait_for_timeout(150)
    pg.click("#motifChips .mchip[data-i='0']"); pg.wait_for_timeout(300)
    pg.select_option("#alnScheme", "chemistry"); pg.wait_for_timeout(300)
    pg.screenshot(path=O + "2_aln_chem.png")
    pg.select_option("#alnScheme", "identity")
    pg.select_option("#alnRef", index=1)
    # build NJ then FastTree
    pg.click(".tab[data-tab='tree']"); pg.click(".method[data-m='nj']"); pg.click("#btnBuild")
    pg.wait_for_function("() => /finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=120000)
    pg.click(".method[data-m='fasttree']"); pg.click("#btnBuild")
    pg.wait_for_function("() => /FastTree finished|bad/.test(document.querySelector('#buildStatus').textContent)", timeout=120000)
    pg.wait_for_timeout(1200)
    # colour + name a clade via the click menu (the Rickettsia clade parent of a known tip)
    def clade_node():
        node_k = pg.evaluate("""() => [...document.querySelectorAll('#treeBox text.tip')].find(x=>x.textContent.includes('Rconor')).dataset.k""")
        lab = pg.query_selector(f"#treeBox text.tip[data-k='{node_k}']").bounding_box()
        best = None
        for h in pg.query_selector_all("#treeBox circle.hit"):
            bb = h.bounding_box()
            if bb and bb['x'] < lab['x'] - 20 and abs(bb['y'] - lab['y']) < 40:
                if best is None or bb['x'] > best[1]['x']: best = (h, bb)
        return best[0]
    clade_node().click(); pg.wait_for_timeout(200)
    pg.click("#menu .sw i[data-c='#E69F00']"); pg.wait_for_timeout(400)
    clade_node().click(); pg.wait_for_timeout(200)
    pg.click("#menu button:has-text('Name this clade')"); pg.wait_for_timeout(500)
    # data columns: group strip + length bars + numeric heatmap
    pg.evaluate("document.getElementById('colsPop').open = true"); pg.wait_for_timeout(200)
    for key in ["meta:organism group", "len", "meta:test value"]:
        pg.check(f"#colsBody input[data-key='{key}']"); pg.wait_for_timeout(150)
    pg.select_option("#colsBody select[data-type='meta:test value']", "heat"); pg.wait_for_timeout(200)
    pg.click("#vSearch")  # close popover
    pg.check("#vAlign"); pg.wait_for_timeout(300)
    # alignment window beside the tree at the SxxK motif
    pg.evaluate("document.getElementById('alnPop').open = true"); pg.wait_for_timeout(200)
    pg.select_option("#apWin", "motif:SxxK"); pg.wait_for_timeout(400)
    pg.click("#vSearch")
    tip = pg.query_selector("#treeBox text.tip"); tb = tip.bounding_box()
    pg.mouse.move(tb['x'] + 5, tb['y'] + 4); pg.wait_for_timeout(300)
    res['hover_path'] = pg.evaluate("() => !!document.querySelector('#treeBox .pathhl')")
    res['tree_tip'] = pg.inner_text("#treeTip") if pg.is_visible("#treeTip") else None
    pg.evaluate("() => document.getElementById('viewCard').scrollIntoView()")
    pg.screenshot(path=O + "3_tree_pub.png")
    pg.click("#segStyle button[data-v='presentation']"); pg.wait_for_timeout(500)
    pg.screenshot(path=O + "4_tree_pres.png")
    pg.click("#segLayout button[data-v='circular']"); pg.wait_for_timeout(500)
    pg.click("#segStyle button[data-v='dark']"); pg.wait_for_timeout(500)
    pg.evaluate("() => document.getElementById('viewCard').scrollIntoView()")
    pg.screenshot(path=O + "5_tree_circ_dark.png")
    pg.click("#segLayout button[data-v='rect']"); pg.click("#segStyle button[data-v='publication']"); pg.wait_for_timeout(300)
    # collapse weak branches
    pg.evaluate("() => { const s=document.getElementById('vContract'); s.value=90; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); }"); pg.wait_for_timeout(500)
    res['contract_nodes'] = pg.evaluate("() => document.querySelectorAll('#treeBox circle.hit').length")
    pg.evaluate("() => { const s=document.getElementById('vContract'); s.value=0; s.dispatchEvent(new Event('change')); }"); pg.wait_for_timeout(300)
    res['full_nodes'] = pg.evaluate("() => document.querySelectorAll('#treeBox circle.hit').length")
    # zoom and minimap
    pg.click("#zIn"); pg.click("#zIn"); pg.wait_for_timeout(300)
    res['minimap'] = pg.is_visible("#minimap")
    pg.evaluate("() => document.getElementById('viewCard').scrollIntoView()")
    pg.screenshot(path=O + "6_zoom.png")
    pg.click("#zFit"); pg.wait_for_timeout(200)
    # saved style
    pg.click("#styleSave"); pg.wait_for_timeout(200)
    res['styles'] = pg.eval_on_selector_all("#styleSel option", "o => o.map(x => x.textContent)")
    # figure dialog
    pg.click("#exFigure"); pg.wait_for_timeout(600)
    pg.fill("#figTitle", "Class A PBPs"); pg.select_option("#figWidth", "85"); pg.wait_for_timeout(500)
    res['fig_info'] = pg.inner_text("#figInfo")
    pg.screenshot(path=O + "7_figure.png")
    with pg.expect_download() as d: pg.click("#figSVG")
    svg = open(d.value.path()).read(); res['fig_svg'] = [len(svg), 'mm"' in svg, svg.count('<text')]
    with pg.expect_download() as d: pg.click("#figPNG6")
    res['fig_png_bytes'] = len(open(d.value.path(), 'rb').read())
    pg.click("#figClose")
    with pg.expect_download() as d: pg.click("#exSVG")
    res['svg_export_has_hits'] = 'class="hit"' in open(d.value.path()).read()
    # unrooted
    pg.click("#segLayout button[data-v='unrooted']"); pg.wait_for_timeout(400)
    res['unrooted_tips'] = pg.evaluate("() => document.querySelectorAll('#treeBox text.tip').length")
    # project save and reopen keeps the new settings
    pg.evaluate("window.showSaveFilePicker = undefined")   # the download fallback (no system dialog in tests)
    with pg.expect_download() as d: pg.click("#btnSave"); pg.click("#menu [data-kind=phylosense]")   # 2.2: the first Save asks for the kind of file
    import gzip
    proj = json.loads(gzip.decompress(open(d.value.path(), 'rb').read()))
    res['saved_view'] = {k: proj['view'][k] for k in ('style', 'support', 'align', 'columns')}
    res['saved_motifs'] = [m['pattern'] for m in proj['motifs']]
    res['steps'] = [pg.inner_text(f".step[data-tab='{t}'] small") for t in ('seqs', 'aln', 'tree')]
    res['errors'] = errs
    b.close()
print(json.dumps(res, indent=1))
