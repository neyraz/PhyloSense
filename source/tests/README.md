# Tests used during development

Not needed to use or rebuild the app. These scripts drive the app in a headless
Chrome (Python + Playwright) or test the tree code directly (Node.js):

| Script | What it checks |
|---|---|
| `e2e.py` | Whole protein workflow: example data, MAFFT (compared with normal MAFFT), trimming, all three tree methods, viewer edits, exports, saving and reopening a project |
| `e2e2.py` | DNA, protein-coding DNA (codon alignment), fetching accessions, pre-aligned input, colouring from a table, 300 sequences |
| `e2e3.py` | Stop buttons, the "alignment needs update" warning, unrooted layout, printing, New project |
| `smoke.py` | Quick run through all three steps with screenshots (light or dark: `python smoke.py dark`) |
| `features.py` | The 1.1 features: groups table, motifs, colour schemes, styles, data columns, alignment window, hover, collapse slider, zoom, saved styles, figure exports |
| `tree_model_test.js` | Reading and writing Newick, rerooting, midpoint rooting, ladderizing |
| `nj_test.js`, `nj_ref.py` | Neighbor-Joining compared with Biopython |
| `render_check.js` | Draws trees to SVG files for a visual check |
| `render_v2.js` | Every 2.0 drawing option (half circle, curved, wedges, hidden names, cladogram) on 1- to 300-tip trees: no errors, tips lined up, drawings fit the width |
| `look.py` | The 2.0 look controls in the app: Elegant and Classic look, palettes, layouts, clade colouring, removing and undoing (`python look.py dark` for the dark theme) |
| `dbtest.py` | UniProt and NCBI search, adding hits, and taxonomy look-up (needs internet) |
| `guidetest.py` | The guide: contents, find, help links, light and dark |
| `pwatest.py` | The GitHub folder served from a local web server: manifest, offline service worker, icons (start `python -m http.server 8765` in `dist/PhyloSense-github` first) |
| `screens.py` | The screenshots used in the GitHub README (needs internet) |

They contain folder paths of the build computer and use reference results made
there with the normal programs, so they need adjusting before they run elsewhere.
