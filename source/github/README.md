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

- **Add sequences**: paste or drop FASTA files, fetch by accession, **search UniProt and NCBI**, or **BLAST one protein** at EMBL-EBI and pick the hits by identity, coverage and species.
- **Align** with MAFFT 7.525 (Auto, L-INS-i, G-INS-i, E-INS-i, FFT-NS-i, FFT-NS-2), including codon-aware alignment of protein-coding DNA. Trim gappy columns; see conservation, a sequence logo and motifs.
- **Build trees** with Neighbor-Joining (seconds), FastTree 2.2 (approximate maximum likelihood) or IQ-TREE 3.1.4 (ModelFinder, ultrafast bootstrap, SH-aLRT), with live progress; run several IQ-TREE searches side by side on several processor cores and keep the best. Or **open a Newick or Nexus tree** made elsewhere.
- **Colour by taxonomy**: one click looks up the lineage (domain to species) of every sequence at UniProt or NCBI.
- **Visualise**: rectangular, circular, half-circle and unrooted layouts; curved branches; clade wedges and bands; 24 colour palettes (colour-blind safe, journal styles, chart and slide colours); clade names kept apart; support dots; group rings, bars and heatmaps; an alignment window and **Pfam domain diagrams** beside the tree; **ancestral residues** at a motif on every inner node.
- **Filter and tidy**: include or exclude sequences by taxonomy, organism, length or other fields; remove near-duplicates at an identity you choose (for example 95%); undo; mark your sequences of interest.
- **Compare**: two trees face to face (tanglegram) with the Robinson–Foulds distance, and a pairwise identity table in tree order.
- **Export** publication figures (SVG, PDF, PNG at 300 or 600 dpi, journal column widths) and multi-panel figures with panel letters; Newick, FigTree (NEXUS) and iTOL files with colours; a methods report (PDF) with every setting, version and reference; and all results in one .zip.
- **Work on several sessions at once**, each in its own tab; an alignment, tree or BLAST search keeps running while you work in another session, and a large notice shows what is running, for how long, with Stop and Show buttons.
- **Keep your work**: save a session as a small `.phylosense` file, or as a **double-click `.html` file** that opens PhyloSense with your session on any computer, without installing anything. Recent sessions are also kept automatically in the browser and listed on the Home screen.
- **Tidy options**: every setting sits in a left panel, grouped in categories that open and close, so the tree keeps the room.

Works for genes, protein-coding genes and proteins, and for organisms through marker genes such as 16S rRNA or RpoB. Trees from whole genomes are not supported yet.

## Use it

- **Online**: open **https://neyraz.github.io/PhyloSense/** in Microsoft Edge or Google Chrome. Click **Install** on the Home screen (or in the address bar) to install it as an app ([how](docs/HOSTING.md#5-install-it-as-an-app)); it then opens without internet and opens `.phylosense`, FASTA and tree files you double-click.
- **As a file**: download [`index.html`](index.html) (the whole app is this one file, about 4 MB) and double-click it. It works from a OneDrive or network folder and needs no installation or administrator rights.

## Quick start

1. On the Home screen, click **Try the example**, or **Start a new tree** and add your own sequences.
2. **Alignment**: keep *Auto* and click **Align**.
3. **Tree**: choose **Fast: FastTree** and click **Build tree**.
4. In the left panel, click **Get taxonomy** and **Colour clades by group** (*Colours and groups*) and **Elegant look** (*Look*).
5. **Figure for a paper…** saves a PDF, SVG or PNG; **Save** keeps everything in one `.phylosense` file or in a double-click `.html` file.

The **Guide** button in the app (and [docs/GUIDE.md](docs/GUIDE.md)) explains every option and how to read a tree: rooting, branch lengths, support values and common pitfalls.

## Screenshots

| Home screen | Sequences, with a database search | Alignment |
|---|---|---|
| ![Home screen](assets/screenshots/home.png) | ![Sequences](assets/screenshots/sequences.png) | ![Alignment](assets/screenshots/alignment.png) |
| **The Tree page: options panel and two sessions in tabs** | **Rectangular tree with taxonomy** | **Pfam domains and ancestral residues at the SxxK motif** |
| ![The Tree page with the options panel and session tabs](assets/screenshots/workspace.png) | ![Tree](assets/screenshots/tree-rect.png) | ![Protein domains and ancestral residues](assets/screenshots/tree-domains.png) |
| **Filtering sequences by taxonomy and length** | **Two trees compared, with the Robinson–Foulds distance** | **A multi-panel figure: tree and identity table** |
| ![Filtering sequences by taxonomy and length](assets/screenshots/filter.png) | ![A FastTree and a Neighbor-Joining tree face to face, with lines joining the same sequences](assets/screenshots/compare.png) | ![A multi-panel figure with a tree and an identity table](assets/screenshots/panels.png) |

## Privacy

MAFFT, FastTree and IQ-TREE are compiled to WebAssembly and run on your own computer, inside the page. Your sequences stay on your computer, except the one protein you choose to BLAST (sent to EMBL-EBI); *Protein domains* sends only checksums of the proteins to UniProt, and *Search*, *Fetch* and *Get taxonomy* send only search words, accession numbers or organism names to UniProt or NCBI.

## How to cite

Use **Cite this repository** on GitHub (from [CITATION.cff](CITATION.cff)), and cite the programs you used: MAFFT, FastTree or IQ-TREE (with ModelFinder and the bootstrap method). The full list with DOIs is in the [guide](docs/GUIDE.md#how-to-cite), and the *Run details* text under each tree lists what was used.

## For developers

The [`source`](source) folder holds everything needed to rebuild `index.html`: the page and code (`src/`), the WebAssembly engines and how they were compiled (`engines/`, `engine-builds/`), the logo scripts (`brand/`) and the automatic tests (`tests/`). Run `python build.py` there (Python 3, no extra packages). See [source/README.md](source/README.md).

## Licence and credits

PhyloSense is free software under the GNU General Public License, version 2 or (at your option) any later version ([LICENSE](LICENSE)). It bundles, compiled to WebAssembly:

- **MAFFT 7.525** by K. Katoh and colleagues (BSD licence),
- **FastTree 2.2.0** by M. N. Price, P. S. Dehal and A. P. Arkin (GNU GPL),
- **IQ-TREE 3.1.4** by the IQ-TREE development team (GNU GPL).

Their licences are shown under *About & licences* in the app. The logo lettering is set in Inter (SIL Open Font License). Group colours start from the Okabe–Ito colour-blind-safe palette; the other palettes come from Paul Tol, ColorBrewer, Tableau and matplotlib, the ggsci package for R (Nan Xiao) and the Office themes.

Made by Neeraj Kumar.
