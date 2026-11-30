import pathlib
from playwright.sync_api import sync_playwright
O = pathlib.Path("out")
def img(n, h=None, w=None): return f'<img src="{n}" style="{f"height:{h}px;" if h else ""}{f"width:{w}px;" if w else ""}display:block">'
html = f"""<html><body style="margin:0;font-family:sans-serif">
<div style="display:flex;gap:24px;padding:20px;background:#fff;align-items:flex-end">
  {img('logo-mark.svg',192)}{img('logo-mark-circuit.svg',192)}{img('logo-mark-small.svg',64)}{img('logo-mark.svg',32)}{img('logo-mark-small.svg',32)}{img('logo-mark-small.svg',16)}{img('logo-mark.svg',16)}{img('logo-mark-circuit.svg',32)}{img('logo-mark-circuit.svg',16)}{img('logo-mark-mono.svg',64)}
</div>
<div style="padding:20px;background:#fff">{img('logo.svg',110)}<div style="height:16px"></div>{img('logo-circuit.svg',110)}</div>
<div style="padding:20px;background:#0d1117">{img('logo-dark.svg',110)}<div style="height:16px"></div>{img('logo-circuit-dark.svg',110)}</div>
</body></html>"""
(O / "preview.html").write_text(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome"); pg = b.new_page(viewport={"width": 1100, "height": 700})
    pg.goto(f"file://{O.resolve()}/preview.html"); pg.wait_for_timeout(300); pg.screenshot(path=str(O / "preview.png"), full_page=True); b.close()
