# Changelog

## 2.5 (2 December 2026)

**Sequences page**
- **Filter sequences**: rules on taxonomy (any column of the groups table, such as *Phylum* or *Genus*), organism, name, description, accession, source, length, checks or marks, combined with *all* or *any*. Then **keep only**, **leave out**, **select**, **mark** or **remove** the matching sequences, or show only the matching rows.
- **Remove near-duplicates…**: groups sequences at an identity you choose (for example 95%, counted over the shorter sequence as in CD-HIT) and keeps the longest (or first) of each group; marked sequences and the BLAST query are always kept.
- **Undo** for changes to the list of sequences; sequences added later stay.
- A **list of steps** is kept with each session (sequences added, searches and BLAST settings, taxonomy, groups tables, filters, near-duplicates).

**Tree page**
- **Mark sequences of interest** with a star, circle, square, triangle or diamond, in your own colours, with bold names if you like and a legend entry (for example *This study*).
- **Collapse clades by group** into named triangles such as *Rhizobium (45)*, and **Expand all**.
- From the tree menu: **Open this clade in a new session** (with its part of the alignment and the clade as a tree), **Leave out of the next alignment**, **Remove from this tree**.
- **Compare two trees**: a tanglegram with lines joining the same sequences or organisms (also between sessions), branches turned to reduce crossing lines, and the **Robinson–Foulds distance**.
- **Identity table**: pairwise identity as a heatmap in tree or alignment order; CSV, SVG and PNG.

**Export**
- **Multi-panel figure**: two to four trees, identity tables or comparisons with panel letters (A, B…), at journal widths; SVG, PDF and PNG.
- **FigTree (NEXUS)** with the colours of names and clades, and **iTOL files** (tree, labels, coloured ranges, colour strip with legend, marks as symbols).
- **Methods report (PDF)**: every step and setting, program versions, references and the tree.
- **Results (.zip)**: input FASTA, sequence table, BLAST and search results, alignments, identity table, trees, figures, the report and the session in one file.

**Other**
- Build settings (method, model, bootstrap, seed, cores, alignment method) are saved with each session.
- An optional **Windows notification** when a job of more than 15 seconds ends while you work in another window.

## 2.4 (1 December 2026)

- A **large notice in the middle of the screen** while BLAST, an alignment, a tree build or another job runs, in any session: what runs and where, what it is doing, the time so far, a progress bar, and **Show** and **Stop** buttons. **Hide** shrinks it to a small button at the bottom right. When a job ends, the notice shows the result for a few seconds.

## 2.3 (1 December 2026)

**Clade names**
- Clade names no longer overlap. In the circular and half-circle layouts, names of small neighbouring clades move apart along the ring, with a thin line back to their arc; on a very crowded ring a name moves one line further out. In the rectangular layout, names that would touch are spread up and down.
- A named clade inside another named clade gets its own arc or bracket, one step further out.

**Colour palettes**
- 24 palettes instead of 2, in three kinds: **colour-blind safe** (Okabe–Ito, Tol Bright, Muted and Light, Viridis, Cividis), **journal styles** (Nature, Science, NEJM, Lancet, JAMA, JCO, BMJ, Frontiers) and **charts and slides** (Tableau 10 and 20, ColorBrewer Set1, Set2, Dark2 and Paired, Office, Observable, Vibrant).
- The palette menu has moved to *Colours and groups*, with a strip that shows its colours. Viridis and Cividis spread from dark to light over however many groups there are.

## 2.2 (1 December 2026)

**Simpler screens**
- All options of each step are now in a **left panel**, grouped in categories that open and close (for example *Build a tree*, *Layout*, *Look*, *Branch support*, *Colours and groups*, *Data beside the tree*, *Ancestral residues*, *Export and styles*). Nothing was removed.
- The panel scrolls on its own and stays in view; it folds into a strip of icons to give the tree the full width. PhyloSense remembers which categories you keep open.

**Several sessions at once**
- Each session has its own **tab** at the top; **+** (Alt+N) opens a new one, and **Open…** opens saved sessions in new tabs.
- An alignment, a tree build or a BLAST search **keeps running** while you work in another session; the tab shows when it is running and when it has finished.

**Session files**
- **Save** now offers two kinds of file: the small **`.phylosense`** session file, or a **double-click `.html` file** that holds PhyloSense together with the session and opens it on any computer, without installing anything.
- Both kinds open with **Open…** and by dropping them on the page; the installed app opens a double-clicked `.phylosense` file in a new tab.

**Logo**
- The same logo (the circuit-style tree with five coloured ends) is now used everywhere: the header, the browser tab icon, the app icons, the README and the social preview.

## 2.1 (1 December 2026)

**Home and sessions**
- A **Home screen** explains what PhyloSense does, shows *Continue where you left off*, the recent sessions and how to install the app. Click the logo at any time to return to it; nothing is lost.
- Sessions are saved in PhyloSense's own **`.phylosense` format** (one compressed file). **Save** writes back to the same file (Ctrl+S), **Save as…** makes a copy (Ctrl+Shift+S), **Open…** (Ctrl+O) also reads 2.0 and Cladex projects.
- **Autosave**: a copy of your work is kept in the browser a few seconds after every change; the last ten sessions are listed on the Home screen.
- **Install as an app** from the Home screen when PhyloSense is opened from its web address; the installed app opens `.phylosense`, FASTA and tree files.
- **One click** switches between light and dark (right-click to follow the computer again).

**New analyses**
- **BLAST** one protein at EMBL-EBI (NCBI BLAST+, blastp) against UniProtKB/Swiss-Prot, UniProtKB (bacteria or all) or UniRef90/50; filter the hits by identity, coverage and one per species, and add them with your query.
- **Open tree files**: Newick (also several trees per file) and Nexus with translate tables, to colour, root, label and export trees made elsewhere.
- **Protein domains**: Pfam domain diagrams beside the tree, looked up in UniParc by checksum (the sequences are not sent).
- **Ancestral residues**: IQ-TREE reconstructs the most likely residues at a motif or chosen positions on every inner node; shown where they change (or at every node), coloured by probability, with a CSV table.
- **Searches side by side**: run several complete IQ-TREE searches at once, one per processor core, after one ModelFinder run, and keep the tree with the best log-likelihood.

## 2.0 (30 November 2026): PhyloSense

The app has a new name, PhyloSense (earlier versions were called Cladex), a new logo and the tagline *Align. Analyze. Visualize.*

**Sequences**
- Search UniProt (reviewed or all) and NCBI (Protein or Nucleotide), see the hits with organism and length, and add the ones you tick. Whole genomes (over 100,000 letters) cannot be added.
- **Get taxonomy**: looks up the lineage of every sequence (domain, phylum, class, order, family, genus, species) at UniProt or NCBI Taxonomy and adds it to the groups table. PhyloSense then colours by the most detailed rank with 2–8 groups.

**Tree views**
- New half-circle layout with the root at the bottom.
- Curved branches; clade colours as bands or as wedges from the root; names can be hidden (dots instead).
- Palettes: colour-blind safe (default) or vibrant.
- **Elegant look** and **Classic look** buttons.
- **Colour clades by group** colours every clade whose sequences share a group and names the largest clade of each group; **Name the root**; **Remove clade colours**.
- Cladograms now line up all tips.
- Circular layouts: clade names are written horizontally and the drawing is fitted to them; names that would overlap are moved outwards with dotted leaders.
- Unrooted layout: names that would overlap are fanned out with dotted leaders, and the tree is centred.
- Hovering a node shows both SH-aLRT and UFBoot values when IQ-TREE computed both.

**Help and hosting**
- A built-in **Guide** (also `docs/GUIDE.md`) explains every option and how to read trees, with references, and *Help* links open it at the right section.
- When served from a web site such as GitHub Pages, PhyloSense can be installed as an app and opens offline.
- Theme and saved styles from Cladex carry over.

## 1.1 (November 2026): Cladex

Light and dark themes; a progress bar across the three steps; length bars, histogram and checks on the sequences page; alignment colour schemes, sequence logo, reference numbering and motif search; live progress of FastTree and IQ-TREE; tree cards; Publication, Presentation and Dark tree styles; support dots; lined-up names; shaded clades and clade names; data columns; an alignment window beside the tree; hover paths; zoom and minimap; collapse weakly supported branches; animations; groups tables; figure mode with journal widths; saved styles.

## 1.0 (November 2026): Cladex

First version: MAFFT, FastTree, IQ-TREE and Neighbor-Joining running in the browser; rectangular, circular and unrooted trees; rooting, collapsing and colouring; SVG, PNG, PDF and Newick export; project files.
