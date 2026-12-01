"""2.1: BLAST at EMBL-EBI (mocked: this server is blocked by EBI), hit filters, adding hits and the query; theme toggle; Home/logo."""
import json, pathlib, re, urllib.parse
from playwright.sync_api import sync_playwright
APP = "file:///home/claude/treeapp/dist/PhyloSense.html"
OUT = pathlib.Path("out"); res = {}
QUERY = "MKFVKYFLILAVCCILLGAGSIYGLYRYIEPQLPDVATLKDVRLQIPMQIYSADGELIAQYGEKRRIPVTLDQIPPEMVKAFIATEDSRFYEHHGVDPVGIFRAGSALLRGTRYGGASTVSQQLAREMLITPEKRLSRKLKEVLLAHQIEKQFTKDEILELYLNKVY"
def hit(acc, os_, ox, ident, qf, qt, e, length=850, desc="Penicillin-binding protein 1A"):
    return {"hit_num": 1, "hit_def": f"SP:{acc} {desc} OS={os_} OX={ox}", "hit_db": "SP", "hit_id": acc + "_X", "hit_acc": acc, "hit_desc": f"{desc} OS={os_} OX={ox} GN=mrcA",
            "hit_len": length, "hit_os": os_, "hit_uni_de": desc, "hit_uni_os": os_, "hit_uni_ox": str(ox),
            "hit_hsps": [{"hsp_num": 1, "hsp_expect": e, "hsp_identity": ident, "hsp_query_from": qf, "hsp_query_to": qt}]}
RESULT = {"program": "blastp", "query_len": len(QUERY), "hits": [
    hit("P02918", "Escherichia coli (strain K12)", 83333, 100.0, 1, len(QUERY), 0.0),
    hit("Q9KNU5", "Vibrio cholerae serotype O1", 243277, 72.5, 1, 150, 1e-60),
    hit("P31776", "Haemophilus influenzae", 71421, 61.0, 5, 140, 1e-40),
    hit("P31777", "Haemophilus influenzae", 71421, 59.0, 5, 140, 1e-38),          # same species as above
    hit("Q1D9N4", "Myxococcus xanthus DK 1622", 246197, 25.0, 1, 150, 1e-6),       # below 30% identity
    hit("O66874", "Aquifex aeolicus", 224324, 45.0, 100, 140, 1e-8),                 # low coverage
]}
FASTA = {a: f">sp|{a}|TEST_{a} Penicillin-binding protein OS=Test OX=1\nMKTESTSEQUENCE{a}AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\n" for a in ["P02918", "Q9KNU5", "P31776", "P31777", "Q1D9N4", "O66874"]}
calls = []
def ebi(route):
    req = route.request; u = req.url; calls.append(req.method + " " + u.split("ncbiblast")[1] if "ncbiblast" in u else u)
    if u.endswith("/run"):
        form = urllib.parse.parse_qs(req.post_data or ""); res["blast_form"] = {k: v[0][:40] for k, v in form.items()}
        return route.fulfill(status=200, body="ncbiblast-R20261201-000001-0001-12345678-p1m", content_type="text/plain")
    if "/status/" in u:
        n = sum(1 for c in calls if "/status/" in c)
        return route.fulfill(status=200, body="RUNNING" if n < 2 else "FINISHED", content_type="text/plain")
    if "/result/" in u: return route.fulfill(status=200, body=json.dumps(RESULT), content_type="application/json")
    return route.fulfill(status=404, body="?")
def uniprot(route):
    u = urllib.parse.unquote(route.request.url); accs = re.findall(r"[OPQ]\d[A-Z0-9]{3}\d", u)
    res.setdefault("uniprot_requests", []).append(sorted(set(accs)))
    return route.fulfill(status=200, body="".join(FASTA[a] for a in sorted(set(accs)) if a in FASTA), content_type="text/plain")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx = b.new_context(viewport={"width": 1366, "height": 900}); pg = ctx.new_page(); errs = []
    ctx.add_init_script("try { localStorage.setItem('PhyloSense-sections', JSON.stringify({'*': true})) } catch (e) {}")   # 2.2: every options section in the side panels starts open
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e))); pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.route("**/Tools/services/rest/ncbiblast/**", ebi); pg.route("https://rest.uniprot.org/**", uniprot)
    pg.add_init_script("window.__fastSleep = true")
    pg.goto(APP); pg.wait_for_timeout(800)
    # Home -> logo -> theme
    res["start_on_home"] = pg.is_visible("#tab-home")
    pg.click("#homeStart"); pg.wait_for_timeout(200); res["after_start"] = pg.is_visible("#tab-seqs")
    pg.click("#segFetch button[data-v='blast']"); pg.wait_for_timeout(200)
    pg.fill("#blastSeq", ">my query PBP1A fragment\n" + QUERY)
    pg.fill("#blastEmail", "test@example.org"); pg.select_option("#blastDb", "uniprotkb_bacteria")
    pg.evaluate("() => { const s = window.setTimeout; window.setTimeout = (f, t, ...a) => s(f, t >= 5000 ? 30 : t, ...a); }")   # skip the 5 s polling wait
    pg.click("#btnBlast")
    pg.wait_for_function("() => /BLAST finished|did not work|no hits/.test(document.getElementById('fetchStatus').textContent)", timeout=60000)
    res["status"] = pg.inner_text("#fetchStatus"); res["title"] = pg.inner_text("#hitsTitle")
    res["head"] = pg.inner_text("#hitsHead").replace("\t", " | ")
    rows = pg.evaluate("[...document.querySelectorAll('#hitsBody tr')].map(r => [r.querySelector('input').checked, ...[...r.querySelectorAll('td')].slice(1).map(td => td.textContent)])")
    res["rows"] = rows
    pg.check("#hfOnePer"); pg.click("#hfApply"); pg.wait_for_timeout(100)
    res["ticked_one_per_species"] = pg.evaluate("[...document.querySelectorAll('#hitsBody input:checked')].map(c => c.closest('tr').children[1].textContent)")
    res["add_button"] = pg.inner_text("#hitsAdd")
    pg.click("#hitsAdd")
    pg.wait_for_function("() => /Added|Could not/.test(document.getElementById('fetchStatus').textContent)", timeout=30000)
    res["added_status"] = pg.inner_text("#fetchStatus")
    res["seqs"] = pg.evaluate("window.__app.project.seqs.map(s => [s.name, s.source || '', s.taxid || ''])")
    pg.screenshot(path=str(OUT / "v21_blast.png"), full_page=False)
    # logo -> Home keeps the work; theme toggle
    pg.click("#btnHome"); pg.wait_for_timeout(300)
    res["home_continue"] = pg.inner_text("#homeContinueInfo")
    t = [pg.evaluate("document.documentElement.dataset.theme")]
    pg.click("#btnTheme"); t.append(pg.evaluate("document.documentElement.dataset.theme")); pg.click("#btnTheme"); t.append(pg.evaluate("document.documentElement.dataset.theme"))
    res["theme_clicks"] = t
    pg.click("#homeContinueBtns button >> nth=0"); pg.wait_for_timeout(300); res["continue_buttons"] = pg.evaluate("[...document.querySelectorAll('#homeContinueBtns button')].map(b => b.textContent)"); res["continue_tab"] = [x for x in ["home", "seqs", "aln", "tree"] if pg.is_visible("#tab-" + x)]
    res["seq_count_kept"] = pg.evaluate("window.__app.project.seqs.length")
    res["calls"] = calls
    print(json.dumps(res, indent=1)); print("errors:", errs)
    b.close()
