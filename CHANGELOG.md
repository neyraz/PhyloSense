# Changelog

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
