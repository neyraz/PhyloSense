# Tests used during development

Not needed to use or rebuild the app. The older scripts open the app as `PhyloSense.html#seqs`, which skips the Home screen, and (since 2.2) open every category of the side panels before the page loads, so all controls are on screen. These scripts drive the app in a headless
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
| `v21a.py` | 2.1: `.phylosense` sessions (save, New, open), autosave and recent sessions after a reload, opening Newick and Nexus trees, protein domains (needs internet) and ancestral residues |
| `v21b.py` | 2.1: IQ-TREE searches side by side (ModelFinder once, then several searches; fixed model), the cores note, ancestral-residue label modes and the left margin |
| `v21c.py` | 2.1: BLAST with the EMBL-EBI and UniProt replies simulated (hit table, filters, one per species, adding hits and the query), the logo and Home screen, one-click theme |
| `v21d.py` | 2.1 on the web version (same local server as `pwatest.py`): file handlers in the manifest, install card, dark mode |
| `v22a.py` | 2.2: several sessions in tabs, an alignment and a FastTree build that carry on while another session is shown, closing tabs, saving as `.phylosense` and as a double-click `.html` file, opening both (also by opening the `.html` file directly), recent sessions |
| `v22b.py` | 2.2: a BLAST search that finishes in the background (EMBL-EBI and UniProt replies simulated), and a quick job (adding hits) that keeps the session shown until it ends |
| `v22c.py` | 2.2: an IQ-TREE build that carries on in a hidden session, Stop belonging to the session that started it, closing a session while it runs |
| `v24.py` | 2.4: the running-jobs notice in the middle of the screen: BLAST (EMBL-EBI replies simulated), MAFFT and a quick job, two sessions, Hide and the small button, Stop and Show from the notice, the finished state (`python v24.py dark` for the dark theme). The other scripts start with the notice small (`PhyloSense-jobpanel` set to `small` in the browser's storage) so it does not cover what they click |
| `v23.py` | 2.3: clade names never overlap (half circle, circle, rectangular, nested names) on a tree made by `node make_v23_data.js`; every palette in the menu colours the clades and shows its strip (`python v23.py dark` for the dark theme) |

They contain folder paths of the build computer and use reference results made
there with the normal programs, so they need adjusting before they run elsewhere.
