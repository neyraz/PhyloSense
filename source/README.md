# PhyloSense 2.5 (source) — Align. Analyze. Visualize.

PhyloSense builds phylogenetic trees from protein, DNA or protein-coding DNA
sequences. Alignment, trimming, tree building and drawing all run inside the
browser on your own computer: nothing to install, no server, and your sequences
are not uploaded. (*Search*, *Fetch* and *Get taxonomy* send search words, accession
numbers or organism names to UniProt or NCBI; *BLAST* sends the one protein you
search with to EMBL-EBI; *Protein domains* sends only checksums of the proteins to UniProt.)

Earlier versions were called Cladex. What changed is in `CHANGELOG.md` of the
GitHub kit; how to use every option is in `docs/GUIDE.md` (also built into the app
as the **Guide** button).

## New in 2.5

- **Sequences page**: filters (taxonomy and other fields; keep, leave out, select,
  mark or remove), near-duplicate removal at a chosen identity, undo, and a list of
  steps kept with each session.
- **Tree page**: marks for sequences of interest, collapse clades by group, open a
  clade as a new session, leave out or remove sequences from the tree menu,
  tanglegrams with the Robinson–Foulds distance, and an identity table.
- **Export**: multi-panel figures, FigTree NEXUS and iTOL files with colours, a
  methods report (PDF) and a results .zip; build settings per session; Windows
  notifications for long jobs.
- New code files: `src/comparekit.js` (tree comparison, identity, near-duplicates)
  and `src/filekit.js` (.zip, CSV and PDF writing, without extra libraries).

## New in 2.4

- A **large notice in the middle of the screen** while BLAST, an alignment, a
  tree build or another job runs (any session), with the time so far, what it is
  doing, and Show, Stop and Hide buttons.

## New in 2.3

- **Clade names no longer overlap**: in circular and half-circle trees they move
  apart along the ring (with a thin line back to their arc), in rectangular trees
  up and down; nested names get their own arc or bracket.
- **24 colour palettes** in *Colours and groups*: colour-blind safe (Okabe–Ito,
  Paul Tol's sets, Viridis, Cividis), journal styles (from the ggsci R package)
  and chart and slide colours (Tableau, ColorBrewer, Office, Observable).

## New in 2.2

- Every option of a step sits in a **left panel**, grouped in categories that
  open and close; the panel scrolls on its own and folds into a strip of icons.
- **Several sessions at once**, one tab each; an alignment, tree build or BLAST
  search keeps running while another session is shown.
- **Save** makes a small `.phylosense` file or a **double-click `.html` file**
  (PhyloSense with the session inside, about 4 MB) that opens on any computer.
- One logo everywhere (header, browser tab, app icons).

## New in 2.1

- A **Home screen** (click the logo to return to it without losing anything),
  sessions in PhyloSense's own **`.phylosense`** format (Save, Save as, Open,
  Ctrl+S / Ctrl+O), **autosave** with a list of recent sessions, an **Install**
  button and file handling when installed, and a one-click light/dark switch.
- **BLAST** one protein at EMBL-EBI and pick the hits by identity, coverage and species.
- **Open tree files** (Newick, Nexus) made by other programs.
- **Protein domain diagrams** (Pfam, looked up in UniParc by checksum) beside the tree.
- **Ancestral residues** at a motif or chosen positions on every inner node (IQ-TREE).
- **Searches side by side**: several IQ-TREE searches at once, one per processor core.

## New in 2.0

- Search UniProt and NCBI and pick the hits; **Get taxonomy** for every sequence.
- Half-circle layout, curved branches, clade wedges, hidden names, palettes,
  **Elegant look**, **Colour clades by group**, root names; aligned cladograms;
  better circular and unrooted layouts (no overlapping names).
- A built-in guide with help links; the PhyloSense name, logo and app icons;
  installable as an app when hosted on GitHub Pages.

## Use it

Open `dist/PhyloSense.html` in Microsoft Edge or Google Chrome (double-click it).
That one file is the whole app: copy it anywhere, keep it on OneDrive, or put it
on a website.

1. **Sequences**: paste FASTA, drop FASTA files, or fetch UniProt / NCBI
   accessions. The sequence type (protein, DNA, protein-coding DNA) is detected
   and can be changed. Problems are flagged: identical sequences, stop codons,
   unusually short sequences, coding sequences whose length is not a multiple of 3.
   Names can be edited; untick a sequence to leave it out.
2. **Alignment**: MAFFT (Auto, L-INS-i, G-INS-i, E-INS-i, FFT-NS-i, FFT-NS-2).
   Protein-coding DNA is aligned as protein and translated back, so codons stay
   in frame. Columns with too many gaps are removed before tree building (you
   choose the %). Already aligned? Use "Use my sequences as they are".
3. **Tree**: three levels.
   - Quick: Neighbor-Joining, seconds, optional bootstrap.
   - Fast: FastTree, approximate maximum likelihood with SH-like support.
   - Publication: IQ-TREE, model selection and 1,000 ultrafast bootstraps.
     Keep the tab in front while it runs (browsers slow down background tabs).

   Every tree you build stays in the "Trees" table, so you can compare them.
4. **Viewer**: rectangular, circular or unrooted layout; click a branch to root
   the tree there; click a node or a name to collapse, swap, name or colour a
   clade; support values; search; undo; export SVG, PNG, Newick or PDF.
   "Load table to colour tips" takes a CSV or tab-separated table with a header
   row: first column the sequence name (or an accession that appears in it),
   other columns groups such as class or organism group.
5. **Save** puts everything (sequences, alignment, all trees, colours, domains,
   ancestral residues) into one compressed `.phylosense` session file, or into a
   double-click `.html` file that holds the app as well; **Open…** brings either
   back in a new tab (and also reads older `.json` projects). A copy of every open
   session is also kept automatically in the browser and listed under *Recent
   sessions* on the Home screen.
6. **Sessions**: **+** opens another session in a new tab; long jobs keep running
   in their own session while you work in another one.

## What is in this folder

| Path | What it is |
|---|---|
| `dist/PhyloSense.html` | The finished app (the only file needed to use it) |
| `src/index.html` | Page layout and styles |
| `src/app.js` | Everything the page does |
| `src/tree.js` | Reading, rooting, editing and drawing trees |
| `src/alnkit.js` | Alignment colours, sequence logo, numbering and motif search |
| `src/comparekit.js` | Comparing trees (Robinson–Foulds distance, tanglegrams), the identity table and near-duplicate groups |
| `src/filekit.js` | Writing .zip, CSV and PDF files (no extra libraries) |
| `src/workers/` | Small scripts that run each program in the background, so the page never freezes |
| `src/guide.html` | The in-app guide, made from `docs/GUIDE.md` by `tools/make_guide.py` |
| `docs/GUIDE.md` | The guide (edit this one) |
| `engines/` | MAFFT, FastTree and IQ-TREE compiled to WebAssembly |
| `examples/` | The two example data sets offered on the Sequences page, and the small tree drawn on the Home screen |
| `licences/` | Licence texts |
| `engine-builds/` | How the three programs were compiled (scripts and the IQ-TREE patch) |
| `tests/` | Automatic tests used during development |
| `brand/` | Scripts that draw the logo, app icons and preview picture (`make_brand.py`, then `make_assets.py`) |
| `tools/` | `make_guide.py` (guide → `src/guide.html`) and `make_github_kit.py` (the folder for GitHub) |
| `build.py` | Packs all of the above into `dist/PhyloSense.html` |

## Change something and rebuild

1. Edit the files in `src/`.
2. In this folder run `python build.py` (Python 3, no extra packages).
3. Open the new `dist/PhyloSense.html`.

Changed the guide? Run `python tools/make_guide.py` first (needs the `markdown` package).
The logo scripts need `fontTools`, `uharfbuzz` and Playwright; they are only needed to redraw the logo.

No Python on your computer? Small changes can also be made directly in
`dist/PhyloSense.html` with a text editor. The app's own code is in the last two
`<script>` blocks at the end of the file. The very long lines of letters and
numbers are the compressed programs: leave those alone. Changes made this way
are lost if you later rebuild from `src/`.

How the double-click session files work: when the page starts, the app keeps a
copy of its own HTML (`PAGE_SOURCE` at the top of `src/app.js`). Saving as `.html`
writes that copy with the session added at the end, as a
`<script type="application/x-phylosense-session" id="psSession">` element holding
the compressed session in base64. When such a file opens, the app finds that
element and opens the session.

## Rename the app

Change `APP_NAME`, `APP_VERSION` and `APP_TAGLINE` at the top of `build.py` and rebuild;
the file becomes `dist/<NewName>.html`. Saved projects still open after a rename.

## Put it online

`python tools/make_github_kit.py` makes `dist/PhyloSense-github/`: the app as
`index.html` with the web-app manifest, offline support, icons, logo, README,
licence, citation file and this source folder. Upload it to a GitHub repository
and turn on GitHub Pages; `docs/HOSTING.md` in that folder explains every click,
including installing PhyloSense as an Edge app.

**Licences.** The app contains IQ-TREE and FastTree, which are licensed under
the GNU GPL (version 2 or any later version). If you share the app, for example
on GitHub Pages, share it under the GPL too, keep the "About & licences" text
that is built into the app, and publish the `engine-builds` folder with it so
others can rebuild the programs. MAFFT (BSD licence) only requires that its
copyright notice stays included, which it does. This is a summary, not legal
advice.

## Test results (2-core cloud computer, Chrome, 30 Nov – 1 Dec 2026)

| Data | Step | Time |
|---|---|---|
| 34 class A PBPs (protein) | MAFFT auto → L-INS-i (identical to normal MAFFT) | 13 s |
| | Neighbor-Joining + 100 bootstraps | 0.4 s |
| | FastTree LG+G20 | 2.6 s |
| | IQ-TREE LG+G4 + 1,000 ultrafast bootstraps | 3 min 21 s |
| 17 DNA sequences | IQ-TREE, full model selection (TIM2+F+I+G4) | 22 s |
| 300 proteins | MAFFT auto → FFT-NS-i | 32 s |
| | Neighbor-Joining | 0.3 s |
| | FastTree | 25 s |
| 14 PBPs, 799 columns | IQ-TREE, model selection among 4 matrices, no bootstrap | 53 s |
| | IQ-TREE LG+G4, no bootstrap: one search | 40 s |
| | IQ-TREE LG+G4, 2 searches side by side (2 cores) | 43 s |
| 34 PBPs, FastTree tree | Ancestral residues at SxxK (4 positions, 32 inner nodes) | 3 s |
| | Protein domains (UniParc, 34 of 34 found) | 2 s |

Times on your own computer will differ.

## About processor cores

In the browser, one IQ-TREE search runs on one processor core: IQ-TREE's own
multithreading needs shared-memory threads, which browsers allow only on web
servers that send special security headers (GitHub Pages and files opened from
disk cannot). *Searches side by side* therefore runs several complete IQ-TREE
searches in separate background workers, after one ModelFinder run, and keeps the
tree with the best log-likelihood. Splitting ModelFinder itself between workers was
tried and left out: IQ-TREE's model search builds on its own earlier results, so a
split run tested a different set of models and could pick a different (worse) model.

## Not in this version yet

- Genome mode (trees from many genes or whole genomes)
- "Tree doctor": warnings about very long branches, low support, unstable sequences
