#!/usr/bin/env python3
"""Assemble the app into ONE self-contained HTML file: dist/<AppName>.html

Everything the app needs is inside: the page, the code, the three WebAssembly
engines (gzip-compressed, base64), the example data and the licences.
"""
import base64, gzip, pathlib, re, sys

APP_NAME = "PhyloSense"
APP_VERSION = "2.0"
APP_TAGLINE = "Align. Analyze. Visualize."
HERE = pathlib.Path(__file__).resolve().parent
SRC, ENG, DIST = HERE / "src", HERE / "engines", HERE / "dist"
TESTDATA = HERE / "examples"      # the two example data sets offered on the Sequences page
LIC = HERE / "licences"

def b64gz(path):
    return base64.b64encode(gzip.compress(path.read_bytes(), compresslevel=9, mtime=0)).decode()

def read(p):
    return pathlib.Path(p).read_text()

licences = "\n\n".join([
    f"{APP_NAME} {APP_VERSION} bundles these programs, compiled to WebAssembly:",
    "MAFFT 7.525 (core) - BSD licence:\n" + read(LIC / "MAFFT-license.txt").strip(),
    "IQ-TREE 3.1.4 - GNU General Public License v2. Source: https://github.com/iqtree/iqtree3 (commit 6100a5f) with a small WebAssembly build patch.",
    "FastTree 2.2.0 - Copyright (C) 2008-2015 The Regents of the University of California, GNU General Public License v2. Source: https://github.com/morgannprice/fasttree",
    "How the three programs were compiled to WebAssembly (build scripts and the IQ-TREE patch) is described in the engine-builds folder of the source kit.",
    "Text of the GNU General Public License, version 2:\n" + read(LIC / "GPL-2.0.txt").strip(),
])

parts = {
    "__WORKER_SHARED__": read(SRC / "workers/shared.js"),
    "__MAFFT_GLUE__": read(ENG / "mafft.js"),
    "__MAFFT_DRIVER__": read(ENG / "mafft-driver.js"),
    "__MAFFT_RUNNER__": read(SRC / "workers/mafft-runner.js"),
    "__IQ_GLUE__": read(ENG / "iqtree3-web.js"),
    "__IQ_RUNNER__": read(SRC / "workers/iqtree-runner.js"),
    "__FT_GLUE__": read(ENG / "fasttree.js"),
    "__FT_RUNNER__": read(SRC / "workers/fasttree-runner.js"),
    "__NJ_WORKER__": read(SRC / "workers/nj-worker.js"),
    "__MAFFT_WASM__": b64gz(ENG / "mafft.wasm"),
    "__IQ_WASM__": b64gz(ENG / "iqtree3-web.wasm"),
    "__FT_WASM__": b64gz(ENG / "fasttree.wasm"),
    "__EX_PBP__": read(TESTDATA / "aPBP.fasta").strip(),
    "__EX_DNA__": read(TESTDATA / "dna_unaligned.fasta").strip(),
    "__LICENCES__": licences.replace("<", "&lt;"),
    "__ALNKIT__": read(SRC / "alnkit.js"),
    "__TREEKIT__": read(SRC / "tree.js"),
    "__APP_JS__": read(SRC / "app.js"),
    "__GUIDE__": read(SRC / "guide.html"),
}
for k, v in parts.items():
    if "</script" in v.lower():
        sys.exit(f"{k} contains </script>")

page = read(SRC / "index.html")
for k, v in parts.items():
    if page.count(k) != 1:
        sys.exit(f"placeholder {k} found {page.count(k)} times")
    page = page.replace(k, v)
page = page.replace("__APP_NAME__", APP_NAME).replace("__APP_VERSION__", APP_VERSION).replace("__APP_TAGLINE__", APP_TAGLINE)
left = sorted(set(re.findall(r"__[A-Z][A-Z_]+__", page)) - {"__app", "__proto__"})
left = [x for x in left if x not in ("__dirname", "__filename")]
if left:
    print("note: leftover markers:", left[:10])
DIST.mkdir(exist_ok=True)
out = DIST / f"{APP_NAME}.html"
out.write_text(page)
print(f"{out}  {out.stat().st_size / 1e6:.2f} MB")
