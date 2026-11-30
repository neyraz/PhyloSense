# PhyloSense 2.0 (source) — Align. Analyze. Visualize.

PhyloSense builds phylogenetic trees from protein, DNA or protein-coding DNA
sequences. Alignment, trimming, tree building and drawing all run inside the
browser on your own computer: nothing to install, no server, and your sequences
are not uploaded. (Only *Search*, *Fetch* and *Get taxonomy* use the internet,
sending search words, accession numbers or organism names to UniProt or NCBI.)

Earlier versions were called Cladex. What changed is in `CHANGELOG.md` of the
GitHub kit; how to use every option is in `docs/GUIDE.md` (also built into the app
as the **Guide** button).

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
5. **Save project** puts everything (sequences, alignment, all trees, colours)
   into one `.treeproject.json` file; **Open project** brings it back.

## What is in this folder

| Path | What it is |
|---|---|
| `dist/PhyloSense.html` | The finished app (the only file needed to use it) |
| `src/index.html` | Page layout and styles |
| `src/app.js` | Everything the page does |
| `src/tree.js` | Reading, rooting, editing and drawing trees |
| `src/alnkit.js` | Alignment colours, sequence logo, numbering and motif search |
| `src/workers/` | Small scripts that run each program in the background, so the page never freezes |
| `src/guide.html` | The in-app guide, made from `docs/GUIDE.md` by `tools/make_guide.py` |
| `docs/GUIDE.md` | The guide (edit this one) |
| `engines/` | MAFFT, FastTree and IQ-TREE compiled to WebAssembly |
| `examples/` | The two example data sets offered on the Sequences page |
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

## Test results (2-core cloud computer, Chrome, 30 Nov 2026)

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

Times on your own computer will differ.

## Not in this version yet

- Genome mode (trees from many genes or whole genomes)
- Finding homologs by BLAST from inside the app
- "Tree doctor": warnings about very long branches, low support, unstable sequences
- Protein domain diagrams next to the tree
- Using several processor cores
- Autosave
