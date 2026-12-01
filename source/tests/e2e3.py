#!/usr/bin/env python3
"""Checks: Stop buttons, stale-alignment warning, unrooted layout, print, New project."""
import json, pathlib, time
from playwright.sync_api import sync_playwright

APP = "file:///home/claude/treeapp/dist/PhyloSense.html#seqs"
OUT = pathlib.Path("/home/claude/treeapp/tests/out")
res = {}
def wait(page, sel, pattern, t):
    page.wait_for_function(f"() => /{pattern}/.test(document.querySelector('{sel}').textContent)", timeout=t * 1000, polling=300)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})); localStorage.setItem('PhyloSense-jobpanel', JSON.stringify('small')) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    page = ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())
    page.goto(APP)
    page.wait_for_function("() => ['engMAFFT','engFastTree','engIQTREE'].every(id => document.getElementById(id).classList.contains('ok'))", timeout=60000)
    page.click("#exPbp")
    # stop MAFFT during L-INS-i, then align quickly with FFT-NS-2
    page.click(".tab[data-tab='aln']"); page.click("#btnAlign"); page.wait_for_timeout(2500); page.click("#btnAlignStop")
    wait(page, "#alnStatus", "Stopped", 10); res["mafft_stop"] = page.inner_text("#alnStatus")
    page.wait_for_function("() => document.getElementById('engMAFFT').classList.contains('ok')", timeout=30000)
    page.select_option("#alnMethod", "fftns2"); page.click("#btnAlign"); wait(page, "#alnStatus", "Aligned|bad", 120)
    res["mafft_after_stop"] = page.inner_text("#alnStatus")
    # stop IQ-TREE, then run FastTree
    page.click(".tab[data-tab='tree']"); page.click(".method[data-m='iqtree']"); page.click("#btnBuild"); page.wait_for_timeout(3000)
    page.click("#btnBuildStop"); wait(page, "#buildStatus", "Stopped", 10); res["iqtree_stop"] = page.inner_text("#buildStatus")
    page.wait_for_function("() => document.getElementById('engIQTREE').classList.contains('ok')", timeout=30000)
    page.click(".method[data-m='fasttree']"); page.click("#btnBuild"); wait(page, "#buildStatus", "finished|bad", 120)
    res["fasttree_after_stop"] = page.inner_text("#buildStatus")
    # unrooted layout + print
    page.click("#segLayout button[data-v='unrooted']"); page.wait_for_timeout(400)
    res["unrooted_svg"] = page.evaluate("() => !!document.querySelector('#treeBox svg') && document.querySelectorAll('#treeBox text.tip').length")
    page.evaluate("() => document.getElementById('viewCard').scrollIntoView()")
    page.screenshot(path=str(OUT / "11_unrooted.png"))
    page.click("#exPDF"); page.wait_for_timeout(1500)
    # stale warning after deselecting a sequence
    page.click(".tab[data-tab='seqs']"); page.click("#seqBody tr:nth-child(2) input.inc")
    page.click(".tab[data-tab='aln']"); res["stale_banner_visible"] = page.is_visible("#alnStale")
    res["tab_info_aln"] = page.inner_text("#tabInfoAln")
    # new project
    page.click("#btnNew"); page.wait_for_timeout(300)
    res["after_new"] = page.evaluate("() => [__app.project.seqs.length, __app.project.runs.length, !!__app.project.alignment]")
    res["errors"] = errors
    browser.close()
print(json.dumps(res, indent=1))
