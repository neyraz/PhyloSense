<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" alt="PhyloSense: Align. Analyze. Visualize." width="460">
  </picture>
</p>

<p align="center"><b>Phylogenetic trees from DNA and protein sequences, in your browser.</b><br>
MAFFT alignment · FastTree and IQ-TREE trees · publication figures · nothing to install, nothing uploaded</p>

<p align="center">
  <a href="https://neyraz.github.io/PhyloSense/"><b>Open PhyloSense</b></a> ·
  <a href="docs/GUIDE.md">Guide</a> ·
  <a href="docs/HOSTING.md">Hosting and installing</a> ·
  <a href="CHANGELOG.md">What's new</a>
</p>

![A half-circle tree of class A penicillin-binding proteins in PhyloSense, coloured by taxonomy](assets/screenshots/tree-elegant.png)

## What it does

- **Add sequences**: paste or drop FASTA files, fetch by accession, or **search UniProt and NCBI** and pick the hits.
- **Align** with MAFFT 7.525 (Auto, L-INS-i, G-INS-i, E-INS-i, FFT-NS-i, FFT-NS-2), including codon-aware alignment of protein-coding DNA. Trim gappy columns; see conservation, a sequence logo and motifs.
- **Build trees** with Neighbor-Joining (seconds), FastTree 2.2 (approximate maximum likelihood) or IQ-TREE 3.1.4 (ModelFinder, ultrafast bootstrap, SH-aLRT), with live progress.
- **Colour by taxonomy**: one click looks up the lineage (domain to species) of every sequence at UniProt or NCBI.
- **Visualise**: rectangular, circular, half-circle and unrooted layouts; curved branches; clade wedges and bands; support dots; group rings, bars and heatmaps; an alignment window beside the tree.
- **Export** publication figures (SVG, PDF, PNG at 300 or 600 dpi, journal column widths), Newick files, and a methods text with program versions.

Works for genes, protein-coding genes and proteins, and for organisms through marker genes such as 16S rRNA or RpoB. Trees from whole genomes are not supported yet.

## Use it

- **Online**: open **https://neyraz.github.io/PhyloSense/** in Microsoft Edge or Google Chrome. You can install it as an app from the browser menu ([how](docs/HOSTING.md#5-install-it-as-an-app)); it then also opens without internet.
- **As a file**: download [`index.html`](index.html) (the whole app is this one file, about 4 MB) and double-click it. It works from a OneDrive or network folder and needs no installation or administrator rights.

## Quick start

1. Click **34 class A PBPs (protein)** to load the example, or add your own sequences.
2. **Alignment**: keep *Auto* and click **Align**.
3. **Tree**: choose **Fast: FastTree** and click **Build tree**.
4. Click **Get taxonomy**, **Colour clades by group** and **Elegant look**.
5. **Figure…** saves a PDF, SVG or PNG; **Save project** keeps everything in one file.

The **Guide** button in the app (and [docs/GUIDE.md](docs/GUIDE.md)) explains every option and how to read a tree: rooting, branch lengths, support values and common pitfalls.

## Screenshots

| Sequences, with a database search | Alignment | Rectangular tree with taxonomy |
|---|---|---|
| ![Sequences](assets/screenshots/sequences.png) | ![Alignment](assets/screenshots/alignment.png) | ![Tree](assets/screenshots/tree-rect.png) |

## Privacy

MAFFT, FastTree and IQ-TREE are compiled to WebAssembly and run on your own computer, inside the page. Your sequences are never uploaded. Only *Search*, *Fetch* and *Get taxonomy* use the internet, and they send only search words, accession numbers or organism names to UniProt or NCBI.

## How to cite

Use **Cite this repository** on GitHub (from [CITATION.cff](CITATION.cff)), and cite the programs you used: MAFFT, FastTree or IQ-TREE (with ModelFinder and the bootstrap method). The full list with DOIs is in the [guide](docs/GUIDE.md#how-to-cite), and the *Run details* text under each tree lists what was used.

## For developers

The [`source`](source) folder holds everything needed to rebuild `index.html`: the page and code (`src/`), the WebAssembly engines and how they were compiled (`engines/`, `engine-builds/`), the logo scripts (`brand/`) and the automatic tests (`tests/`). Run `python build.py` there (Python 3, no extra packages). See [source/README.md](source/README.md).

## Licence and credits

PhyloSense is free software under the GNU General Public License, version 2 or (at your option) any later version ([LICENSE](LICENSE)). It bundles, compiled to WebAssembly:

- **MAFFT 7.525** by K. Katoh and colleagues (BSD licence),
- **FastTree 2.2.0** by M. N. Price, P. S. Dehal and A. P. Arkin (GNU GPL),
- **IQ-TREE 3.1.4** by the IQ-TREE development team (GNU GPL).

Their licences are shown under *About & licences* in the app. The logo lettering is set in Inter (SIL Open Font License). Group colours start from the Okabe–Ito colour-blind-safe palette.

Made by Neeraj Kumar.
