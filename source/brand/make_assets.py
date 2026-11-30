"""Render the PNG icons, favicon.ico and the GitHub social preview from the SVG logos.
Needs Playwright (Chrome) and Pillow; run after make_brand.py:  python brand/make_assets.py"""
import json, pathlib, subprocess
from playwright.sync_api import sync_playwright
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "out"; PNG = OUT / "png"; PNG.mkdir(exist_ok=True)
ROOT = HERE.parent

# apple-touch icon: full bleed, a little larger tree than the maskable icon
mask = (OUT / "icon-maskable.svg").read_text()
(OUT / "apple-touch-icon.svg").write_text(mask.replace('translate(9.6 9.6) scale(.7)', 'translate(7.04 7.04) scale(.78)'))

renders = [("logo-mark-small.svg", "icon-16.png", 16), ("logo-mark-small.svg", "icon-32.png", 32), ("logo-mark.svg", "icon-48.png", 48),
           ("apple-touch-icon.svg", "apple-touch-icon.png", 180), ("logo-mark.svg", "icon-192.png", 192), ("logo-mark.svg", "icon-512.png", 512),
           ("icon-maskable.svg", "icon-maskable-512.png", 512), ("logo.svg", "logo.png", None), ("logo-dark.svg", "logo-dark.png", None)]

# the half-circle tree for the social preview, drawn by the app's own renderer
tree_js = r"""
const T = require(process.argv[2]), fs = require('fs');
let t = T.ladderize(T.midpointRoot(T.parseNewick(fs.readFileSync(process.argv[3], 'utf8'))));
const rows = fs.readFileSync(process.argv[4], 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const grp = new Map(rows.map((r) => [r[0], r[2]]));
const pal = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00'];
const vals = [...new Set(rows.map((r) => r[2]))], col = (v) => pal[vals.indexOf(v)] || '#BBBBBB';
const pure = new Map();
(function w(n) { if (!n.children.length) { pure.set(n, grp.get(n.name) || null); return; } n.children.forEach(w); const v = n.children.map((c) => pure.get(c)); pure.set(n, v.every((x) => x && x === v[0]) ? v[0] : null); })(t);
const best = new Map();
(function m(n, inside) { const v = pure.get(n); if (v && !inside && n.children.length && n !== t) { n.color = col(v); const k = T.leafCount(n); if (!best.has(v) || T.leafCount(best.get(v)) < k) best.set(v, n); } n.children.forEach((c) => m(c, inside || (!!v && n !== t))); })(t, false);
for (const [v, n] of best) if (v !== 'Other') n.cladeLabel = v;
const r = T.render(t, { layout: 'half', phylogram: false, curved: true, cladeFill: 'wedge', names: false, width: 820, fontSize: 17, lineWidth: 2.2, background: false,
  support: 'dots', style: 'publication', interactive: false, showLegend: false, rootName: 'Bacteria', groupColor: (l) => col(grp.get(l.name)),
  columns: [{ type: 'strip', title: '', color: (l) => col(grp.get(l.name)) }] });
process.stdout.write(JSON.stringify({ svg: r.svg, w: r.width, h: r.height }));
"""
(OUT / "tree_for_preview.js").write_text(tree_js)
tr = json.loads(subprocess.check_output(["node", str(OUT / "tree_for_preview.js"), str(ROOT / "src" / "tree.js"),
                                          "/home/claude/fasttree-test/nat_pbp_trim_fasta_-lg_-gamma.nwk", str(ROOT / "tests" / "pbp_groups_test.csv")]))
logo = (OUT / "logo.svg").read_text()
social = f"""<html><body style="margin:0">
<div style="width:1280px;height:640px;position:relative;overflow:hidden;background:linear-gradient(135deg,#FFFFFF 0%,#EEF6FF 55%,#DDEEFF 100%);font-family:Inter,Arial,sans-serif">
  <div style="position:absolute;left:64px;top:150px;width:500px">
    <img src="logo.svg" style="width:470px;display:block">
    <div style="margin-top:34px;font-size:25px;line-height:1.45;color:#26405F">Phylogenetic trees from DNA and protein sequences, in your browser.</div>
    <div style="margin-top:22px;font-size:18px;color:#4A6286">MAFFT · FastTree · IQ-TREE&nbsp;&nbsp;—&nbsp;&nbsp;runs on your computer</div>
  </div>
  <div style="position:absolute;right:10px;top:{int((640 - tr['h'] * 0.86) / 2)}px;width:{int(tr['w'] * 0.86)}px">{tr['svg'].replace('<svg ', '<svg style="width:100%;height:auto;display:block" ', 1)}</div>
</div></body></html>"""
(OUT / "social.html").write_text(social)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1280, "height": 640}, device_scale_factor=1)
    for src, dst, size in renders:             # a page next to the SVGs, so the images load from file://
        style = f"width:{size}px;height:{size}px" if size else "height:240px"
        (OUT / "_render.html").write_text(f'<html><body style="margin:0;background:transparent"><img id="i" src="{src}" style="{style};display:block"></body></html>')
        pg.goto(f"file://{OUT / '_render.html'}"); pg.wait_for_function("document.getElementById('i').complete && document.getElementById('i').naturalWidth > 0")
        pg.locator("#i").screenshot(path=str(PNG / dst), omit_background=True)
    pg.goto(f"file://{OUT / 'social.html'}"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(PNG / "social-preview.png"), clip={"x": 0, "y": 0, "width": 1280, "height": 640})
    b.close()
# favicon.ico with 16, 32 and 48 px images
ims = [Image.open(PNG / f"icon-{s}.png").convert("RGBA") for s in (16, 32, 48)]
ims[2].save(PNG / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
print("wrote", sorted(x.name for x in PNG.iterdir()))
