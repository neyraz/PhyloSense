"""One picture of the PhyloSense logo at the sizes it is used (app icon, favicon, lock-ups), for review.
Run after make_brand.py and make_assets.py:  python brand/preview.py"""
import pathlib
from playwright.sync_api import sync_playwright
O = pathlib.Path(__file__).resolve().parent / "out"
cap = lambda t: f'<div style="font:600 13px Inter,Arial;color:#6b6b66;margin:14px 0 8px;letter-spacing:.04em;text-transform:uppercase">{t}</div>'
img = lambda n, h, extra="": f'<img src="{n}" style="height:{h}px;display:block;{extra}">'
html = f"""<html><body style="margin:0;font-family:Inter,Arial">
<div style="display:grid;grid-template-columns:1fr 1fr">
 <div style="padding:26px 30px;background:#fff">{cap('Logo')}{img('logo.svg',104)}
   {cap('App icon, header and favicon sizes')}<div style="display:flex;gap:18px;align-items:flex-end">{img('logo-mark.svg',128)}{img('logo-mark.svg',48)}{img('logo-mark.svg',32)}{img('logo-mark.svg',16)}{img('png/icon-maskable-512.png',64,'border-radius:50%')}</div></div>
 <div style="padding:26px 30px;background:#0d1117">{cap('On dark backgrounds')}{img('logo-dark.svg',104)}</div>
</div>
<div style="padding:22px 30px 30px;background:#f6f6f3">{cap('GitHub social preview (1280 × 640)')}{img('png/social-preview.png',300,'border-radius:10px;box-shadow:0 1px 6px rgba(0,0,0,.15)')}</div>
</body></html>"""
(O / "preview.html").write_text(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome"); pg = b.new_page(viewport={"width": 1200, "height": 700}, device_scale_factor=1.5)
    pg.goto(f"file://{O / 'preview.html'}"); pg.wait_for_timeout(400); pg.screenshot(path=str(O / "PhyloSense-logos.png"), full_page=True); b.close()
print("ok")
