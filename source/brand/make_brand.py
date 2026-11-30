"""PhyloSense brand assets: the logo mark (two designs), lock-ups with the name and tagline,
favicons and app icons. Text is converted to outlines (Inter, SIL Open Font Licence) so the SVGs
look the same everywhere.  Run:  python brand/make_brand.py   (needs fontTools and uharfbuzz)"""
import math, pathlib
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = pathlib.Path(__file__).resolve().parent / "out"
OUT.mkdir(exist_ok=True)
INTER = "/usr/share/fonts/opentype/inter/"
f2 = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")

# ---------- text to outlines ----------
_fonts = {}
def text_path(text, font, size, x, y, tracking=0.0):
    """SVG path data for text set in `font` at `size` px, baseline at (x, y). tracking in em."""
    if font not in _fonts:
        blob = hb.Blob.from_file_path(INTER + font); face = hb.Face(blob)
        tt = TTFont(INTER + font)
        _fonts[font] = (hb.Font(face), face.upem, tt.getGlyphSet(), tt.getGlyphOrder())
    hbf, upem, gs, order = _fonts[font]
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hbf, buf, {"kern": True, "liga": True})
    k = size / upem; pen = 0; out = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        sp = SVGPathPen(gs, ntos=f2)
        gs[order[info.codepoint]].draw(TransformPen(sp, (k, 0, 0, -k, x + (pen + pos.x_offset) * k, y - pos.y_offset * k)))
        out.append(sp.getCommands())
        pen += pos.x_advance + tracking * upem
    return " ".join(out), (pen - tracking * upem) * k

# ---------- mark A: a half-circle ("fan") tree, the shape PhyloSense draws ----------
NAVY, BLUE, SKY = "#0A2A66", "#1565C0", "#19A7CE"
TIPS = ["#5BE0F0", "#3DDC97", "#FFD166", "#FF9F68", "#FF7AB6"]
def fan_tree(cx, cy, R, lw, node_r, tips=TIPS, line="#FFFFFF", ring=True, root_fill="#FFFFFF", simple=False):
    P = lambda r, a: (cx + r * math.cos(math.radians(a)), cy - r * math.sin(math.radians(a)))
    if simple:   # three tips for tiny icons
        nodes = {"R": (0, 90), "A": (R * .42, 120), "T1": (R, 158), "T2": (R, 90), "T3": (R, 22)}
        edges = [("R", "A"), ("A", "T1"), ("A", "T2"), ("R", "T3")]
        tipcols = {"T1": tips[0], "T2": tips[2], "T3": tips[3]}
    else:
        nodes = {"R": (0, 90), "N1": (R * .42, 140), "N2": (R * .36, 66), "N3": (R * .68, 40),
                 "T1": (R, 158), "T2": (R, 123), "T3": (R, 90), "T4": (R, 57), "T5": (R, 22)}
        edges = [("R", "N1"), ("R", "N2"), ("N1", "T1"), ("N1", "T2"), ("N2", "T3"), ("N2", "N3"), ("N3", "T4"), ("N3", "T5")]
        tipcols = {f"T{i + 1}": c for i, c in enumerate(tips)}
    s = []
    if ring:
        x0, y0 = P(R, 180); x1, y1 = P(R, 0)
        s.append(f'<path d="M{f2(x0)} {f2(y0)}A{f2(R)} {f2(R)} 0 0 1 {f2(x1)} {f2(y1)}" fill="none" stroke="{line}" stroke-opacity=".16" stroke-width="{f2(lw * .7)}"/>')
    d = []
    for a, b in edges:
        (ra, aa), (rb, ab) = nodes[a], nodes[b]
        x0, y0 = P(ra, aa); x3, y3 = P(rb, ab); m = (ra + rb) / 2
        x1, y1 = P(m, aa); x2, y2 = P(m, ab)
        d.append(f"M{f2(x0)} {f2(y0)}C{f2(x1)} {f2(y1)} {f2(x2)} {f2(y2)} {f2(x3)} {f2(y3)}")
    s.append(f'<path d="{"".join(d)}" fill="none" stroke="{line}" stroke-width="{f2(lw)}" stroke-linecap="round"/>')
    for t, c in tipcols.items():
        x, y = P(*nodes[t]); s.append(f'<circle cx="{f2(x)}" cy="{f2(y)}" r="{f2(node_r)}" fill="{c}"/>')
    x, y = P(*nodes["R"]); s.append(f'<circle cx="{f2(x)}" cy="{f2(y)}" r="{f2(node_r * .9)}" fill="{root_fill}"/>')
    return "\n  ".join(s)

def mark_a(size=64, simple=False, flat=False, mono=None):
    k = size / 64
    bg = f'<rect width="{size}" height="{size}" rx="{f2(14 * k)}" fill="{mono or "url(#psg)"}"/>'
    grad = "" if (flat or mono) else f'<defs><linearGradient id="psg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{NAVY}"/><stop offset=".55" stop-color="{BLUE}"/><stop offset="1" stop-color="{SKY}"/></linearGradient></defs>'
    if flat: bg = f'<rect width="{size}" height="{size}" rx="{f2(14 * k)}" fill="{BLUE}"/>'
    tips = ["#FFFFFF"] * 5 if mono else TIPS
    cx, cy, R = 32 * k, 48.5 * k, 25 * k
    arcs = ""
    if not simple:   # faint "sensing" arcs behind the tree
        for rr, op in ((R * .55, .14), (R, .2)):
            arcs += f'<path d="M{f2(cx - rr)} {f2(cy)}A{f2(rr)} {f2(rr)} 0 0 1 {f2(cx + rr)} {f2(cy)}" fill="none" stroke="#FFFFFF" stroke-opacity="{op}" stroke-width="{f2(1.6 * k)}"/>'
    body = fan_tree(cx, cy, R if not simple else 23 * k, (3.8 if not simple else 5) * k, (3.6 if not simple else 5.2) * k, tips=tips, simple=simple, ring=False)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">\n  {grad}{bg}\n  {arcs}\n  {body}\n</svg>\n'

# ---------- mark B: a circuit-style tree in two blues (after the example), with colourful pads ----------
DARK, LIGHT = "#0B3D91", "#2E9BFF"
def circuit_tree(lw=3.4, pad=4.3, bg="#FFFFFF", dark=DARK, light=LIGHT, pads=("#19A7CE", "#3DDC97", "#FFD166", "#FF9F68", "#FF7AB6")):
    def poly(pts, r=3.2):           # orthogonal polyline with rounded corners
        d = f"M{f2(pts[0][0])} {f2(pts[0][1])}"
        for i in range(1, len(pts) - 1):
            (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[i + 1]
            ux, uy = (x1 - x0), (y1 - y0); L1 = math.hypot(ux, uy); vx, vy = (x2 - x1), (y2 - y1); L2 = math.hypot(vx, vy)
            rr = min(r, L1 / 2, L2 / 2)
            a = (x1 - ux / L1 * rr, y1 - uy / L1 * rr); b = (x1 + vx / L2 * rr, y1 + vy / L2 * rr)
            d += f"L{f2(a[0])} {f2(a[1])}Q{f2(x1)} {f2(y1)} {f2(b[0])} {f2(b[1])}"
        d += f"L{f2(pts[-1][0])} {f2(pts[-1][1])}"
        return d
    darkp = [poly([(32, 55), (32, 46), (17, 46), (17, 37), (10, 37), (10, 24)]), poly([(17, 37), (24, 37), (24, 17)])]
    lightp = [poly([(32, 46), (41, 46), (41, 38), (32, 38), (32, 12.5)]), poly([(41, 38), (48, 38), (48, 30), (42.5, 30), (42.5, 17)]),
              poly([(48, 30), (54, 30), (54, 24)])]
    s = [f'<path d="{"".join(darkp)}" fill="none" stroke="{dark}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round"/>',
         f'<path d="{"".join(lightp)}" fill="none" stroke="{light}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round"/>']
    for (x, y), c, ring in zip([(10, 24), (24, 17), (32, 12.5), (42.5, 17), (54, 24)], pads, [dark, dark, light, light, light]):
        s.append(f'<circle cx="{x}" cy="{y}" r="{pad}" fill="{c}" stroke="{ring}" stroke-width="{f2(lw * .62)}"/>')
    s.append(f'<circle cx="32" cy="55" r="{f2(pad * .8)}" fill="{dark}"/>')
    for x, y in [(17, 46), (41, 46), (17, 37), (41, 38), (48, 30)]:
        s.append(f'<circle cx="{x}" cy="{y}" r="{f2(lw * .62)}" fill="{bg}" stroke="{dark if x < 32 else light}" stroke-width="{f2(lw * .5)}"/>')
    return "\n  ".join(s)

def mark_b(size=64):
    k = size / 64
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">\n'
            f'  <defs><linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E6F2FF"/></linearGradient></defs>\n'
            f'  <rect x="1" y="1" width="62" height="62" rx="14" fill="url(#pbg)" stroke="#CFE3FA" stroke-width="1.2"/>\n  {circuit_tree()}\n</svg>\n')

def mark_b_small(size=64, mono=None):
    dark, light = (mono, mono) if mono else (DARK, LIGHT)
    lw, pad = 5.6, 6.4
    s = [f'<rect x="1" y="1" width="62" height="62" rx="14" fill="{"#FFFFFF" if mono else "url(#pbg)"}" stroke="#CFE3FA" stroke-width="1.2"/>',
         f'<path d="M32 55V41.5H18.5Q14 41.5 14 37V21" fill="none" stroke="{dark}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round"/>',
         f'<path d="M32 41.5H45.5Q50 41.5 50 37V21M32 41.5V14" fill="none" stroke="{light}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round"/>']
    for (x, y), c, ring in zip([(14, 19), (32, 12.5), (50, 19)], ["#19A7CE", "#FFD166", "#FF7AB6"] if not mono else ["#FFFFFF"] * 3, [dark, light, light]):
        s.append(f'<circle cx="{x}" cy="{y}" r="{pad}" fill="{c}" stroke="{ring}" stroke-width="3.2"/>')
    s.append(f'<circle cx="32" cy="55" r="5" fill="{dark}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">\n'
            f'  <defs><linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E6F2FF"/></linearGradient></defs>\n  ' + "\n  ".join(s) + "\n</svg>\n")

def mark_b_mono(size=64, col="#0A2A66"):
    body = circuit_tree(dark=col, light=col, pads=("#FFFFFF",) * 5)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">\n  {body}\n</svg>\n')

def mark_b_maskable(size=512):
    # full-bleed background; the tree sits inside the central safe zone (80%)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">\n'
            f'  <defs><linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E6F2FF"/></linearGradient></defs>\n'
            f'  <rect width="64" height="64" fill="url(#pbg)"/>\n  <g transform="translate(9.6 9.6) scale(.7)">{circuit_tree()}</g>\n</svg>\n')

# ---------- lock-ups: mark + name + tagline ----------
def lockup(mark_svg_inner, dark=False, tagline=True, w=None):
    name1, name2 = ("#FFFFFF", "#7CC4FF") if dark else (NAVY, BLUE)
    tag = "#A9C3E0" if dark else "#4A6286"
    H = 120 if tagline else 96
    p1, w1 = text_path("Phylo", "Inter-Bold.otf", 58, 128, 70 if tagline else 66, -0.015)
    p2, w2 = text_path("Sense", "Inter-Bold.otf", 58, 128 + w1 - 0.5, 70 if tagline else 66, -0.015)
    parts = [f'<path d="{p1}" fill="{name1}"/>', f'<path d="{p2}" fill="{name2}"/>']
    width = 128 + w1 + w2 + 12
    if tagline:
        p3, w3 = text_path("ALIGN.  ANALYZE.  VISUALIZE.", "Inter-SemiBold.otf", 15.5, 131, 101, 0.14)
        parts.append(f'<path d="{p3}" fill="{tag}"/>'); width = max(width, 131 + w3 + 12)
    width = w or math.ceil(width)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {H}" width="{width}" height="{H}">\n'
            f'  <g transform="translate(8 {(H - 104) / 2:.1f}) scale(1.625)">{mark_svg_inner}</g>\n  ' + "\n  ".join(parts) + "\n</svg>\n")

def inner(svg):  # the content of an <svg> element
    return svg.split(">", 1)[1].rsplit("</svg>", 1)[0]

files = {                                   # main logo: the circuit-style tree; alternative: the fan tree
    "logo-mark.svg": mark_b(),
    "logo-mark-small.svg": mark_b_small(),
    "logo-mark-mono.svg": mark_b_mono(),
    "icon-maskable.svg": mark_b_maskable(),
    "logo-alt-fan-mark.svg": mark_a(),
    "logo-alt-fan-mark-small.svg": mark_a(simple=True),
}
files["logo.svg"] = lockup(inner(files["logo-mark.svg"]))
files["logo-dark.svg"] = lockup(inner(files["logo-mark.svg"]), dark=True)
files["logo-alt-fan.svg"] = lockup(inner(files["logo-alt-fan-mark.svg"]))
files["logo-alt-fan-dark.svg"] = lockup(inner(files["logo-alt-fan-mark.svg"]), dark=True)
for n, t in files.items():
    (OUT / n).write_text(t)
print("wrote", ", ".join(files))
