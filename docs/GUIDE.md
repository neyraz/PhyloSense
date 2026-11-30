# PhyloSense guide

**Align. Analyze. Visualize.** PhyloSense builds phylogenetic trees from DNA or protein sequences, entirely in your web browser. This guide explains every step, every option and how to read the result.

## What PhyloSense is for

PhyloSense takes a set of related sequences, lines them up (an *alignment*) and estimates the family tree that best explains their differences (a *phylogeny*).

| You have… | PhyloSense works on… | Example |
|---|---|---|
| **Genes** (DNA) | The DNA sequences directly | 16S rRNA genes, intergenic regions |
| **Protein-coding genes** | DNA aligned codon by codon, so gaps never break a codon | *mrcA* genes from several strains |
| **Proteins** | Amino-acid sequences | Penicillin-binding proteins from many bacteria |
| **Organisms** | One *marker* gene or protein per organism | 16S rRNA, RpoB or GyrB to place a new isolate |

What it does **not** do yet: build trees from whole genomes (core-genome alignments, many concatenated genes, or genome distances such as ANI). For a species tree from genomes, use a dedicated genome pipeline; PhyloSense is ideal for single genes and protein families.

**Privacy.** The alignment and tree programs (MAFFT 7.525, FastTree 2.2.0 and IQ-TREE 3.1.4) run on your own computer, inside the page. Your sequences are never uploaded. Only the *Search*, *Fetch* and *Get taxonomy* buttons use the internet, and they send only your search words, accession numbers or organism names to UniProt or NCBI.

## Quick start (5 minutes)

1. **Sequences.** Click *34 class A PBPs (protein)* to load the example (or add your own, see below).
2. **Alignment.** Open the *Alignment* step, keep *Auto* and click **Align**.
3. **Tree.** Open the *Tree* step, choose **Fast: FastTree** and click **Build tree**.
4. **Colour it.** Click **Get taxonomy**, then **Colour clades by group**, then **Elegant look**.
5. **Export.** Click **Figure…** and save a PDF, SVG or PNG. Click **Save project** to keep everything.

## Step 1: Add sequences

### Four ways to add sequences

- **Paste** FASTA text into the *Paste* box and click *Add pasted sequences*. A FASTA record is a line starting with `>` (the name) followed by the sequence.
- **Files.** Drop FASTA files anywhere on the page or click *Choose files…* (`.fa`, `.fasta`, `.fas`, `.faa`, `.fna`, `.ffn`, `.txt`, `.aln`).
- **Accessions.** In *From UniProt or NCBI → Accessions*, type accession numbers (one per line or separated by commas) and click **Fetch**. *Detect database* recognises UniProt (for example `P02918`), NCBI Protein (`WP_…`, `NP_…`, `XP_…`) and treats the rest as NCBI Nucleotide.
- **Search.** In *From UniProt or NCBI → Search*, type what you want, choose a database and click **Search**. Tick the hits you want and click **Add selected**.

| Database | Best for | Example searches |
|---|---|---|
| UniProt, reviewed (Swiss-Prot) | Well-annotated proteins; a clean starting set | `gene:mrcA`, `penicillin-binding protein 1A` |
| UniProt, all | Many more proteins, less curated | `gene:mrcA AND taxonomy_id:1224` |
| NCBI Protein | RefSeq and GenBank proteins | `mrcA[gene] AND Myxococcus[orgn]`, add `refseq[filter]` |
| NCBI Nucleotide | Genes such as 16S rRNA | `16S ribosomal RNA[title] AND Myxococcus[orgn] AND 1200:1600[slen]` |

Records longer than 100,000 letters (usually whole genomes) are shown greyed out and cannot be added. Narrow searches give better trees than very large ones: 20–200 well-chosen sequences is a good range.

### Names

PhyloSense makes short, readable names: UniProt records become *Organism gene (accession)*, NCBI proteins become *Organism (accession)*, and other files keep the first word of the FASTA header. The full header is kept as the description. You can **edit any name** in the *Your sequences* table; names must be unique so you can tell tips apart.

### Sequence type

Choose **Protein**, **DNA (non-coding or mixed)** or **DNA, protein-coding**. PhyloSense guesses the type, but check it. In the protein-coding mode the DNA is translated, the proteins are aligned, and the codons are put back in place, so the alignment respects the reading frame (a final stop codon is removed).

### Checks

The *Checks* column and the box under the length histogram flag common problems:

- **Identical** sequences add nothing to the tree. *Remove duplicates* keeps the first copy.
- **Short** sequences (less than half the median length) are often fragments and are placed less reliably.
- **Unusual letters** usually mean the sequence type is wrong.
- **Stop codons inside** a protein or coding sequence often mean a pseudogene, a sequencing error or the wrong reading frame.
- **Same name** as another sequence.
- Fewer than 4 sequences cannot make a meaningful tree.

Untick a sequence to leave it out without deleting it.

### Groups and taxonomy

Colouring sequences by group (genus, phylum, host, protein class…) makes trees much easier to read. There are two ways.

**Get taxonomy** looks up the organism and its lineage (domain, phylum, class, order, family, genus, species) for every sequence:

- UniProt accessions (also inside names such as `PBP1A_Ecoli_P02918`) are looked up at UniProt, which returns the lineage.
- NCBI accessions are looked up at NCBI, then the lineage comes from NCBI Taxonomy.
- Taxon ids (`OX=` in UniProt headers) and organism names in square brackets (as in NCBI headers) also work.

The lineage is added to your groups table as the columns *Organism, Domain, Phylum, Class, Order, Family, Genus* and *Species*. PhyloSense then colours by the most detailed rank that still has 2–8 groups; change it with **Colour by**.

**Load groups table…** reads your own table (CSV or tab-separated, for example exported from Excel). The first column holds sequence names (or accessions, or any unique part of the name); the other columns hold groups or numbers:

```
sequence,class,organism group,MIC
PBP1A_Ecoli_P02918,PBP1A,Gammaproteobacteria,4
PBP1B_Ecoli_P02919,PBP1B,Gammaproteobacteria,8
PBP1A_Bsubti_P39793,PBP1A,Bacillota,0.5
```

Groups get the same colour everywhere: in the sequence table, the alignment and the tree. Columns with numbers can be shown next to the tree as bars or heatmaps.

## Step 2: Align

An alignment puts the sequences in rows so that each **column** holds positions that descend from the same ancestral position (homologous positions). Every tree method compares sequences column by column, so a good alignment is the foundation of a good tree.

### Alignment methods (MAFFT)

| Method | Use it for |
|---|---|
| **Auto** | Most data. MAFFT picks an accurate method for small sets and a fast one for large sets. |
| **L-INS-i** | The most accurate choice for up to about 200 sequences with one conserved domain, such as most protein families. |
| **G-INS-i** | Sequences of similar length that align over their whole length. |
| **E-INS-i** | Sequences with long unalignable regions (for example extra domains or long insertions). |
| **FFT-NS-i** | Medium-size sets; iterative refinement. |
| **FFT-NS-2** | Fast, for large sets (hundreds to thousands of sequences). |

If your sequences are already aligned (same length, with gaps), click **Use my sequences as the alignment**.

### Reading the alignment view

- The **overview** strip shows the whole alignment; click it to jump to a position.
- **Colour**: *By conservation* shades each residue that matches the most common residue of its column, darker when more sequences share it (from 40%, 60% and 80% of the sequences); *By chemistry* (ClustalX-like) colours residues by type (hydrophobic, charged, polar…) where most of the column has that type; *By hydrophobicity* shows hydrophobic residues in orange and hydrophilic ones in blue; *Nucleotides* colours A, C, G and T.
- The **logo** above the alignment shows the information content of each column in bits: tall letters mark conserved positions, short stacks mark variable ones.
- **Number by** a sequence numbers the columns by that sequence's own positions, so you can find residue 62 of your protein.
- **Find motif** highlights a motif in every sequence. Use letters, `x` for any residue, `[ST]` for a choice, `x(2)` for repeats, `<` for the start and `>` for the end. Dashes are allowed: `S-x-x-K` is the same as `SxxK`. Saved motifs appear as chips you can click again.

### Removing gappy columns (trimming)

By default, columns where **more than 50% of the sequences have a gap** are removed before building trees (they are shaded in the alignment view). Such columns are mostly insertions in a few sequences and add noise rather than signal. Lower the threshold (for example 20%) to keep only well-aligned columns of divergent families; raise it (or untick it) for very similar sequences where every site matters. In the protein-coding mode, whole codons are kept or removed. The metrics above the alignment show how many columns go to the tree programs, and both the full and the trimmed alignment can be downloaded.

## Step 3: Build the tree

| | Quick: Neighbor-Joining | Fast: FastTree | Publication: IQ-TREE |
|---|---|---|---|
| **Kind of method** | Distance | Approximately maximum likelihood | Maximum likelihood |
| **Time** | Seconds | Seconds to minutes | Minutes (longer for big sets) |
| **Models** | DNA: Kimura 2-parameter, Jukes–Cantor, p-distance. Protein: Poisson, p-distance | DNA: GTR, Jukes–Cantor. Protein: LG, WAG, JTT; optional Gamma (+G) | **ModelFinder** chooses the best model, or a fixed model |
| **Branch support** | Standard bootstrap (100–1000 replicates) | SH-like local support | Ultrafast bootstrap (UFBoot), optionally with SH-aLRT |
| **Use it for** | A first look | Large sets; checking an alignment | The tree you publish |

**Which one?** Start with FastTree to check that the sequences and alignment make sense. Build the final tree with IQ-TREE and the default *ModelFinder* plus *1000 ultrafast bootstraps* (add SH-aLRT for a second, independent support value).

**ModelFinder** compares many substitution models and picks the one with the best Bayesian information criterion (BIC). For proteins, *common protein models (LG, WAG, JTT, Q.pfam)* is fast and usually enough; *all protein models* tests many more and is slower. **Seed** makes an IQ-TREE run repeatable: the same data, settings and seed give the same tree.

**While it runs.** The live panel shows the stages and the log-likelihood (higher is better); the curve flattening out means the search is converging. The engines run on a single processor core, so keep the browser tab in front: browsers slow down background tabs. **Stop** cancels the run.

**Your trees.** Every tree you build is kept in the *Your trees* gallery with its method, model, support type, log-likelihood and run time. Click a card to show that tree; download its Newick file or the full IQ-TREE report from the card. **Run details** under the tree gives the methods text for your paper (program versions, alignment method, trimming, model and support).

## Reading and interpreting a tree

### Parts of a tree

- **Tips** (leaves) are your sequences. **Nodes** are inferred common ancestors. **Branches** connect them.
- A **clade** is a node with everything descended from it. Sequences in the same clade share a common ancestor that is not shared with sequences outside it.
- Rotating the two branches of a node (*Swap branches*) does not change the tree. Only the grouping matters, not the vertical order of the names, and neighbouring names are not necessarily close relatives.

### The root

The methods in PhyloSense estimate **unrooted** trees: they tell you how the sequences are connected, not where the common ancestor sits. To draw the tree, PhyloSense places the root at the **midpoint** of the longest path between two tips, which is reasonable when sequences evolve at similar rates. A better way is an **outgroup**: include a few sequences that you know branched off earlier (for example a related protein family or a more distant phylum) and click their branch, then *Root on this branch*. The *Unrooted* layout shows the tree without any root.

### Branch lengths and the scale bar

In the *Branch lengths* view, the horizontal length of a branch is the estimated number of changes per site (substitutions per site). The scale bar shows how long a length of, say, 0.1 is: about one change per ten sites. Very long branches can mean a fast-evolving sequence, but also a misaligned sequence, a fragment, or a sequence that does not belong to the family; check them in the alignment. The *Cladogram* view ignores branch lengths and lines up all tips: good for reading the grouping and for elegant figures, but it hides how different the sequences are.

### Branch support

Support values say how strongly the data back each branch (each split of the tree into two groups). They do not mean the same thing for every method:

| Method | Support | How to read it |
|---|---|---|
| Quick (NJ) | Standard bootstrap (%) | Conservative. A common rule of thumb is ≥ 70%, which came from simulations where such clades were real more than 95% of the time under the conditions tested (Hillis & Bull 1993). Treat it as a rough guide. |
| FastTree | SH-like local support (0–1, shown here × 100) | A quick test of each branch against its two nearest alternatives. The FastTree authors give no cut-off; they describe 0.95–1 as strongly supported. |
| IQ-TREE | Ultrafast bootstrap (UFBoot, %) | Less biased than the standard bootstrap, so the numbers are not comparable. The IQ-TREE authors advise relying on a branch only if UFBoot ≥ 95%. |
| IQ-TREE | SH-aLRT (%) + UFBoot | One can be more confident in a clade with SH-aLRT ≥ 80% **and** UFBoot ≥ 95% (IQ-TREE FAQ). |

These recommendations are for single-gene trees. In PhyloSense, **dots** show support: a filled dot for *strong* (default ≥ 95), an open dot for *moderate* (default ≥ 70); change both thresholds next to *Support*. *Numbers* shows the values instead. When IQ-TREE computed both SH-aLRT and UFBoot, the marks use the UFBoot value and hovering a node shows both. **Collapse support below** shows weakly supported branches as unresolved (several branches from one node); this changes only the view, never the tree itself.

### Common pitfalls

- **A gene tree is not a species tree.** Gene duplication, horizontal gene transfer (common in bacteria) and gene loss can make a gene's history differ from the organisms' history.
- **Paralogs mixed with orthologs.** If your set contains several paralogs per organism (for example PBP1A and PBP1B), they form separate clades; compare like with like.
- **Long-branch attraction.** Very long branches can be pulled together artificially. Adding sequences that break up long branches, using a better model (IQ-TREE with ModelFinder) and removing problematic sequences help.
- **Fragments and wrong sequences.** Partial or misannotated sequences produce odd placements and long branches. Use the checks in step 1.
- **Too little information.** Very similar sequences or short alignments give many weakly supported branches. That is a true limitation of the data, not of the program.

## Changing the look

### Layout

- **Rectangular**: the standard layout; best for reading names and for data columns and the alignment window.
- **Circular**: fits many sequences in a square.
- **Half circle**: the root at the bottom centre and tips on an arc; an elegant overview for posters and talks.
- **Unrooted**: shows relationships without a root. Names that would overlap are fanned out with dotted leader lines.

**Branch lengths / Cladogram** switches between true branch lengths and lined-up tips.

### Style and colour

- **Style**: *Publication* (black on white, coloured bands), *Presentation* (thicker, coloured branches) or *Dark*.
- **Branches**: *Straight* or *Curved*.
- **Clade colour**: *Bands* shade a coloured clade from its node to the names; *Wedges* shade it from the root outwards.
- **Names**: untick to hide the names and show small dots instead (hover a dot to see the name).
- **Palette**: *Colour-blind safe* (based on the Okabe–Ito colours, the default) or *Vibrant*. Clade colours made from groups follow the palette.
- **Elegant look** applies a half circle, curved branches, coloured wedges, a cladogram and no names in one click; **Classic look** goes back to a rectangular tree with branch lengths and names.
- **Italic species**, **Line up names** and **Text** size do what they say.

### Clades

- **Colour clades by group** colours every largest clade whose sequences all belong to one group and names the biggest clade of each group. If all sequences share a higher group (for example the domain *Bacteria*), that name is written under the root of the half circle.
- **Click a node** to colour a clade, name it, collapse it into a triangle, swap its branches or root the tree there. Click the root to *Name the root*. Click a name to colour that name.
- **Remove clade colours** clears all clade colours and names. **Undo** reverses any tree edit.

### Data next to the tree

- **Data columns**: show groups as colour strips (rings in circular layouts) and numbers (length, GC content, gaps, or any number column from your table) as bars or heatmaps.
- **Alignment beside tree** (rectangular layout): shows a window of the alignment next to the names, for example around a saved motif.
- **Find sequences**: type part of a name to highlight matching tips.
- **Zoom** with the buttons or Ctrl + mouse wheel; drag to move; the minimap shows where you are. Hover a name to trace its path to the root.
- **Saved styles** store the current look under a name and apply it to other trees and projects.

## Figures and export

**Figure…** prepares a publication figure. Choose the width (one journal column 85 mm, 1.5 columns 120 mm, two columns 175 mm, or custom), the font and the text size in points, and whether to show the legend and the scale bar. The preview shows the result at that size. Save as **SVG** (editable in Inkscape, Illustrator or Affinity Designer), **PDF**, or **PNG** at 300 or 600 dpi. The figure follows the tree view (layout, style, colours, support marks, data columns and the alignment window).

Other exports: **SVG** and **PNG** of the current view, **Print / PDF**, and **Newick** (the tree as text with your names, for iTOL, FigTree, R or Python). The alignment page downloads the full and the trimmed alignment as FASTA.

## Projects, limits and privacy

- **Save project** stores everything (sequences, groups table, alignment, all trees, colours and settings) in one `.json` file on your computer. **Open project…** loads it again; **New** starts over.
- **Offline**: once the page has loaded, aligning and tree building work without internet.
- **Size**: a few hundred sequences of typical gene or protein length work well. IQ-TREE runs on one processor core in the browser, so very large sets take long; use FastTree for them.
- **Network use**: only *Search*, *Fetch* and *Get taxonomy* connect to UniProt (rest.uniprot.org) and NCBI (eutils.ncbi.nlm.nih.gov), sending only search words, accessions or organism names.

## How to cite

Please cite the programs and methods you used (the *Run details* text lists them):

- **MAFFT**: Katoh K, Standley DM (2013) MAFFT multiple sequence alignment software version 7: improvements in performance and usability. *Mol Biol Evol* 30(4):772–780. doi:10.1093/molbev/mst010
- **FastTree**: Price MN, Dehal PS, Arkin AP (2010) FastTree 2 – approximately maximum-likelihood trees for large alignments. *PLoS ONE* 5(3):e9490. doi:10.1371/journal.pone.0009490
- **IQ-TREE**: Wong TKF, Ly-Trong N, Ren H, et al. (2026) IQ-TREE 3: phylogenomic inference software using complex evolutionary models. *Mol Biol Evol* msag117. doi:10.1093/molbev/msag117
- **ModelFinder**: Kalyaanamoorthy S, Minh BQ, Wong TKF, von Haeseler A, Jermiin LS (2017) ModelFinder: fast model selection for accurate phylogenetic estimates. *Nat Methods* 14:587–589. doi:10.1038/nmeth.4285
- **Ultrafast bootstrap**: Hoang DT, Chernomor O, von Haeseler A, Minh BQ, Vinh LS (2018) UFBoot2: improving the ultrafast bootstrap approximation. *Mol Biol Evol* 35(2):518–522. doi:10.1093/molbev/msx281
- **SH-aLRT**: Guindon S, Dufayard JF, Lefort V, Anisimova M, Hordijk W, Gascuel O (2010) New algorithms and methods to estimate maximum-likelihood phylogenies: assessing the performance of PhyML 3.0. *Syst Biol* 59(3):307–321. doi:10.1093/sysbio/syq010
- **Neighbor-Joining**: Saitou N, Nei M (1987) The neighbor-joining method: a new method for reconstructing phylogenetic trees. *Mol Biol Evol* 4(4):406–425.
- **Bootstrap**: Felsenstein J (1985) Confidence limits on phylogenies: an approach using the bootstrap. *Evolution* 39(4):783–791. doi:10.1111/j.1558-5646.1985.tb00420.x

Substitution models (cite the one in your *Run details*):

- **LG**: Le SQ, Gascuel O (2008) An improved general amino acid replacement matrix. *Mol Biol Evol* 25(7):1307–1320. doi:10.1093/molbev/msn067
- **WAG**: Whelan S, Goldman N (2001) A general empirical model of protein evolution derived from multiple protein families using a maximum-likelihood approach. *Mol Biol Evol* 18(5):691–699. doi:10.1093/oxfordjournals.molbev.a003851
- **JTT**: Jones DT, Taylor WR, Thornton JM (1992) The rapid generation of mutation data matrices from protein sequences. *Comput Appl Biosci* 8(3):275–282. doi:10.1093/bioinformatics/8.3.275
- **Q.pfam**: Minh BQ, Dang CC, Vinh LS, Lanfear R (2021) QMaker: fast and accurate method to estimate empirical models of protein evolution. *Syst Biol* 70(5):1046–1060. doi:10.1093/sysbio/syab010
- **GTR**: Tavaré S (1986) Some probabilistic and statistical problems in the analysis of DNA sequences. *Lectures on Mathematics in the Life Sciences* 17:57–86.
- **HKY**: Hasegawa M, Kishino H, Yano T (1985) Dating of the human-ape splitting by a molecular clock of mitochondrial DNA. *J Mol Evol* 22(2):160–174. doi:10.1007/BF02101694
- **Kimura 2-parameter**: Kimura M (1980) A simple method for estimating evolutionary rates of base substitutions through comparative studies of nucleotide sequences. *J Mol Evol* 16(2):111–120. doi:10.1007/BF01731581
- **Jukes–Cantor**: Jukes TH, Cantor CR (1969) Evolution of protein molecules. In: Munro HN (ed) *Mammalian Protein Metabolism*. Academic Press, New York, pp 21–132.

Further reading on support values: Hillis DM, Bull JJ (1993) An empirical test of bootstrapping as a method for assessing confidence in phylogenetic analysis. *Syst Biol* 42(2):182–192; the IQ-TREE FAQ (iqtree.github.io/doc/Frequently-Asked-Questions); the FastTree page (morgannprice.github.io/fasttree).

## Glossary

- **Alignment**: sequences arranged in rows so that each column holds homologous positions.
- **Bootstrap**: repeating the analysis on resampled alignment columns; the support of a clade is the percentage of repeats that recover it.
- **Clade**: an ancestor and all its descendants (a monophyletic group).
- **Cladogram**: a tree drawn without branch lengths; only the grouping is shown.
- **Gamma (+G)**: lets some sites evolve faster than others, which is almost always the case.
- **Homolog / ortholog / paralog**: homologs share an ancestor; orthologs were separated by a speciation, paralogs by a gene duplication.
- **Log-likelihood**: how probable the data are under a tree and model; higher (closer to zero) is better for the same data.
- **Model (substitution model)**: the rules for how residues change over time, such as LG for proteins or GTR for DNA.
- **Newick**: the standard text format for trees, for example `((A:0.1,B:0.2):0.05,C:0.3);`.
- **Outgroup**: sequences known to lie outside the group of interest, used to place the root.
- **Polytomy**: a node with more than two branches; an unresolved part of the tree.
- **Root**: the common ancestor of all sequences in the tree.
- **SH-aLRT / SH-like support**: fast tests of whether a branch is better than its nearest alternatives.
- **Substitutions per site**: the unit of branch lengths; the estimated number of changes per alignment column.
