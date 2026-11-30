# How the three programs were compiled to WebAssembly

All three were compiled with Emscripten 7.0.1 on Linux. The results are in
`../engines/` and are packed into the app by `../build.py`.

| Program | Source | Changes to the source | How it was built |
|---|---|---|---|
| MAFFT 7.525 (core) | `mafft-7.525-without-extensions-src.tgz` from https://mafft.cbrc.jp/alignment/software/ | None. `mafft/mafft_wasm_main.c` chooses which MAFFT program runs; `engines/mafft-driver.js` does the job of the `mafft` shell script (same method choice and the same program arguments, copied from traces made with `mafft/trace_mafft_script.sh`) | `mafft/build_mafft_wasm.sh` |
| FastTree 2.2.0 | `FastTree.c` from https://github.com/morgannprice/fasttree (MD5 `349f6349851726367b631593d3f4e3b7`) | None (double precision, the default in 2.2.0) | `fasttree/build_fasttree_wasm.sh` (rebuilds `engines/fasttree.*` byte for byte) |
| IQ-TREE 3.1.4 | https://github.com/iqtree/iqtree3, commit `6100a5f08984fc48224a1209f9702cc19f46303f` | `iqtree/iqtree3-wasm.patch` (made by `iqtree/patch_iqtree_wasm.py`): small changes so it compiles for WebAssembly | `iqtree/build_wasm.sh`, then `iqtree/link_web.sh` |

The scripts have the folder paths of the build computer at the top; change them
to yours. Checks against the normal programs built from the same source: MAFFT
alignments identical byte for byte; FastTree tree files identical for the
34-protein and DNA tests, and the same topology for 600 proteins; IQ-TREE the
same model, the same tree and the same log-likelihood (within 0.001).
