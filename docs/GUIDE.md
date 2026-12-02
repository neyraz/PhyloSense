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

**Privacy.** The alignment and tree programs (MAFFT 7.525, FastTree 2.2.0 and IQ-TREE 3.1.4) run on your own computer, inside the page. Your sequences stay on your computer, with two exceptions that you start yourself: **BLAST** sends the one protein you search with to EMBL-EBI, and **Protein domains** sends a checksum of each protein (a short fingerprint calculated from the sequence, not the sequence itself) to UniProt. *Search*, *Fetch* and *Get taxonomy* send only your search words, accession numbers or organism names to UniProt or NCBI.

## Quick start (5 minutes)

1. **Sequences.** On the Home screen, click **Try the example** (34 class A penicillin-binding proteins), or **Start a new tree** and add your own (see below).
2. **Alignment.** Open the *Alignment* step, keep *Auto* and click **Align**.
3. **Tree.** Open the *Tree* step, choose **Fast: FastTree** and click **Build tree**.
4. **Colour it.** Click **Get taxonomy**, then **Colour clades by group**, then **Elegant look**.
5. **Export.** Click **Figure for a paper…** and save a PDF, SVG or PNG. Click **Save** to keep everything in one session file.

Click the PhyloSense logo at any time to go back to the Home screen; your work stays as it is, and *Continue where you left off* takes you back.

## Finding your way around

The three steps (*Sequences*, *Alignment* and *Tree*) are the large buttons at the top; each one shows what is done so far. On every step, the **options panel** on the left holds all the settings of that step, grouped in categories:

| Step | Categories in the options panel |
|---|---|
| Sequences | Paste or open files · UniProt, NCBI and BLAST · Examples · Sequence type · Taxonomy and groups · Select and clean up |
| Alignment | Align with MAFFT · Gappy columns · Colours and numbering · Motifs · Download |
| Tree | Build a tree · Your trees · Layout · Look · Branch support · Colours and groups · Data beside the tree · Alignment beside the tree · Ancestral residues · Export and styles |

- Click a category name to open or close it. PhyloSense remembers which categories you keep open.
- The panel scrolls on its own, so the tree or the alignment stays in view while you change settings.
- The small button at the top right of the panel folds it into a narrow strip of icons, which gives the tree or alignment the full width. Click an icon to open that category again.

### Several sessions at once

Each session (one set of sequences with its alignment and trees) has its own **tab** at the top of the page, next to the logo, so you can work on several protein families or genes side by side.

- **+** (or Alt+N) opens a new, empty session in a new tab. **Open…** opens a saved session in a new tab.
- Click a tab to switch to it. Click the name of the session you are in to rename it; the name is used for file names.
- **✕** on a tab (or a click with the middle mouse button) closes that session. If it has changes that are not saved to a file, PhyloSense asks first; a copy stays under *Recent sessions* on the Home screen.
- An alignment, a tree build or a BLAST search **keeps running when you switch** to another session. Its tab shows a spinning circle while it runs and a green dot when it has finished; the result goes into its own session.
- The programs work on **one job at a time**: one alignment and one tree build at once, across all sessions. While one runs, the *Align* or *Build tree* button of the other sessions is greyed out, and pointing at it tells you which session is using the program. A BLAST search can run in each session.
- Quick tasks (*Fetch*, *Search*, *Get taxonomy*, *Protein domains*, adding BLAST hits, *Ancestral residues*, reading files) finish within seconds, before you can switch.

### The running-jobs notice

While a job runs for more than a second (BLAST, an alignment, a tree build or one of the quick tasks, in any session), a large notice in the middle of the screen shows it:

- what is running and in which session, what it is doing now (for example *Waiting in the queue at EMBL-EBI* or the current IQ-TREE stage), how long it has run, and a progress bar when the program reports its progress;
- **Stop** ends that job; **Show** opens its session and page;
- **Hide** turns the notice into a small button at the bottom right that keeps counting; click it to see the notice again. A new job brings the large notice back.

When a job ends, the notice shows how it ended (a green tick, or an orange mark when it stopped or failed) for a few seconds, then shrinks to the small button and disappears. Click anywhere else to close it at once.

**Windows notifications.** Tick *Tell me with a Windows notification…* in the notice, and PhyloSense shows a Windows notification when a job of more than 15 seconds ends while you are working in another window. Click the notification to go back to that session and page. The browser asks for your permission the first time. Browsers do not allow notifications for a page opened from a file, so this works in the installed app and on the web site (neyraz.github.io/PhyloSense), not in a downloaded `PhyloSense.html`.

## Step 1: Add sequences

### Ways to add sequences

- **Paste** FASTA text into the *Paste* box and click *Add pasted sequences*. A FASTA record is a line starting with `>` (the name) followed by the sequence.
- **Files.** Drop FASTA files anywhere on the page or click *Choose files…* (`.fa`, `.fasta`, `.fas`, `.faa`, `.fna`, `.ffn`, `.txt`, `.aln`).
- **Accessions.** In *From UniProt or NCBI → Accessions*, type accession numbers (one per line or separated by commas) and click **Fetch**. *Detect database* recognises UniProt (for example `P02918`), NCBI Protein (`WP_…`, `NP_…`, `XP_…`) and treats the rest as NCBI Nucleotide.
- **Search.** In *From UniProt or NCBI → Search*, type what you want, choose a database and click **Search**. Tick the hits you want and click **Add selected**.
- **BLAST.** In *From UniProt or NCBI → BLAST*, choose one of your proteins (or paste one) and click **BLAST** to collect its relatives (see below).

| Database | Best for | Example searches |
|---|---|---|
| UniProt, reviewed (Swiss-Prot) | Well-annotated proteins; a clean starting set | `gene:mrcA`, `penicillin-binding protein 1A` |
| UniProt, all | Many more proteins, less curated | `gene:mrcA AND taxonomy_id:1224` |
| NCBI Protein | RefSeq and GenBank proteins | `mrcA[gene] AND Myxococcus[orgn]`, add `refseq[filter]` |
| NCBI Nucleotide | Genes such as 16S rRNA | `16S ribosomal RNA[title] AND Myxococcus[orgn] AND 1200:1600[slen]` |

Records longer than 100,000 letters (usually whole genomes) are shown greyed out and cannot be added. Narrow searches give better trees than very large ones: 20–200 well-chosen sequences is a good range.

### BLAST: a data set from one protein

BLAST finds proteins that are similar to one protein of yours, which is the usual way to collect a protein family. PhyloSense sends that protein to the EMBL-EBI Job Dispatcher, which runs NCBI BLAST+ (blastp) and returns the hits. A search usually takes 1–5 minutes; you can keep working meanwhile, also in another session.

- **Query**: one of your proteins (protein-coding DNA is translated first), or a protein sequence you paste.
- **Database**: *UniProtKB/Swiss-Prot* (reviewed, well annotated), *UniProtKB* for bacteria or for all organisms, or *UniRef90* / *UniRef50*, which keep one representative of each cluster of sequences that are at least 90% or 50% identical (a quick way to avoid near-duplicates).
- **Hits and E-value**: how many hits to report and how strict to be. The E-value is the number of hits at least this good expected by chance; 1e-5 or lower is a common cut-off for homologs.
- **E-mail**: EBI asks for an address and uses it only if there is a problem with the job. **Taxon ID** (optional) limits the search to one group, for example 2 for Bacteria or 1224 for Pseudomonadota (NCBI Taxonomy numbers).

The hits table shows each hit's **identity** (in its best local alignment), its **coverage** of your query and the **E-value**. Hits with at least 30% identity and 60% coverage are ticked; change the limits and click **Select matching**, optionally with **one per species**. When you pasted the query, **add my query too** adds it to your sequences. **Add selected** downloads the full sequences from UniProt. Low coverage often means a fragment or a protein that shares only one domain with yours; check the length histogram and the *Checks* column afterwards.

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

Untick a sequence to leave it out without deleting it. *Remove near-duplicates…* also groups sequences that are almost identical (see below).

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

### Filtering sequences

**Filter sequences** (left panel of the Sequences page) finds sequences by what is known about them, then keeps them, leaves them out or removes them. Click **Add a rule**. A rule has three parts: *what to look at*, *how to compare* and a *value*.

- **Taxonomy and groups**: every column of your groups table, including *Domain, Phylum, Class, Order, Family, Genus* and *Species* after *Get taxonomy*. For example *Phylum is Pseudomonadota*, or *Genus is not Streptococcus*.
- **Organism, Name, Description, Accession** and **Source** (Pasted, File, UniProt, NCBI, BLAST query, Example): *is*, *is not*, *contains*, *does not contain*, *starts with*, *is empty* or *is not empty*. Capital letters do not matter. The value box suggests the values found in your sequences, with the number of sequences for each.
- **Length** (without gaps): *at least*, *at most*, *exactly* or *not* a number.
- **Checks**: *has* or *does not have* a problem from the *Checks* column (any problem, identical to another, short, unusual letters, a stop inside, the same name, length not ×3).
- **Mark**: marked or not with a given mark (see *Marking sequences of interest*).

With several rules, choose **all rules must match** or **any rule may match**. The line below counts the matching sequences, and **Show only matching rows** hides the others in the table. Nothing changes until you choose what to do with the matching sequences:

- **Keep only these**: tick them and untick all others.
- **Leave these out**: untick them. They stay in the list but are not aligned.
- **Select these**: tick them; the others stay as they are.
- **Mark these…**: give them a mark, shown in the table and in the tree.
- **Remove these**: delete them from the list (PhyloSense asks first).

The rules are kept with the session. Each action is written in the list of steps with its rules, for example *Filter (Phylum is “Bacillota”): removed 5 sequences*.

### Near-duplicates

Large data sets often contain many almost identical sequences: strains of one species, or one protein deposited several times. They make the tree slower and crowded but add little information. **Remove near-duplicates…** (*Select and clean up*) puts sequences that are at least as identical as you choose (100, 99, 98, 95, 90, 80 or 70% for proteins; DNA also offers 97 and 85%) into groups and keeps one sequence of each group.

- **Identity** is counted as in CD-HIT: identical residues divided by the length of the shorter sequence, after the two are aligned with free end gaps. A fragment that matches part of a longer sequence therefore counts as a near-duplicate of it. At 100%, only identical sequences and sequences contained in a longer one are grouped.
- **Keep in each group**: the longest sequence, or the first one in the list. Marked sequences and your BLAST query are always kept, each in a group of its own.
- **Only the selected sequences** compares only the ticked ones.

**Find near-duplicates** lists the groups: the sequence that is kept and the ones that would go, with their identity to it. Then **Leave them out** (untick them) or **Remove them**. The threshold, the rule used and the numbers are written in the list of steps.

### Undo and the list of steps

**Undo** (*Select and clean up*) reverses the last change made to the list by a filter, near-duplicates, *Remove unselected*, *Remove duplicates*, *Remove all*, or *Leave out* in the tree menu. Removed sequences come back and the ticks it changed are set back; sequences you added afterwards stay. Up to ten changes can be undone, one after the other.

Each session keeps a **list of steps**: the sequences you added (examples, files, pasted, fetched), searches and BLAST runs with their settings, the hits you added, taxonomy look-ups, groups tables, filters and near-duplicates. The list goes into the methods report (see *Figures and export*), so the way the data set was made can be described exactly. An undone step leaves the list.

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
- **Motifs** highlights a motif in every sequence: type it and click **Find**. Use letters, `x` for any residue, `[ST]` for a choice, `x(2)` for repeats, `<` for the start and `>` for the end. Dashes are allowed: `S-x-x-K` is the same as `SxxK`. Saved motifs appear as chips you can click again.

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

**While it runs.** The live panel shows the stages and the log-likelihood (higher is better); the curve flattening out means the search is converging. You can switch to another session in PhyloSense meanwhile, but keep the PhyloSense window or browser tab itself in front: browsers slow down background tabs. **Stop** cancels the run.

**Searches side by side.** In the browser, one IQ-TREE search uses one processor core. (On the command line IQ-TREE can share one search between cores with threads, but browsers allow that kind of shared memory only on specially configured web servers, not on GitHub Pages or for a file on your disk.) If your computer has several cores, **Searches side by side** runs that many complete searches at the same time, each with a different random seed, and keeps the tree with the best log-likelihood. ModelFinder runs once before them, so all searches use the same model. With enough free cores this takes about as long as one search but explores more trees, which helps with difficult data. The *Report* starts with the model table and the log-likelihood of every search, and *Run details* gives the seed of the kept search, so the same tree can be made again with a single run. Leave it at 1 for a normal IQ-TREE run.

### Open a tree made elsewhere

**Open a tree file…** (on the Home screen, and under *Build a tree* on the Tree page), or dropping the file on the page, opens trees made by other programs: Newick files (`.nwk`, `.newick`, `.tree`, `.tre`, IQ-TREE's `.treefile`, `.txt`), also with several trees in one file, and Nexus files (`.nex`, `.nexus`) with or without a translate table. Each tree becomes a card in *Your trees*; root, colour, collapse, label and export it like any other tree. Support values written at the nodes are kept. *Get taxonomy*, groups tables and colouring by group work with the tip names (for example names that contain a UniProt or NCBI accession, or *Genus_species*). Ancestral residues need the alignment, so they are not available for opened trees.

### Your trees

**Settings stay with the session.** The tree method with its settings, and the alignment method, are saved with each session: switching tabs shows the settings of that session, and a new session starts with the settings on screen.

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

These recommendations are for single-gene trees. In PhyloSense, **dots** show support: a filled dot for *strong* (default ≥ 95), an open dot for *moderate* (default ≥ 70); change both thresholds in the *Branch support* category. *Numbers* shows the values instead. When IQ-TREE computed both SH-aLRT and UFBoot, the marks use the UFBoot value and hovering a node shows both. **Collapse below** shows weakly supported branches as unresolved (several branches from one node); this changes only the view, never the tree itself.

### Common pitfalls

- **A gene tree is not a species tree.** Gene duplication, horizontal gene transfer (common in bacteria) and gene loss can make a gene's history differ from the organisms' history.
- **Paralogs mixed with orthologs.** If your set contains several paralogs per organism (for example PBP1A and PBP1B), they form separate clades; compare like with like.
- **Long-branch attraction.** Very long branches can be pulled together artificially. Adding sequences that break up long branches, using a better model (IQ-TREE with ModelFinder) and removing problematic sequences help.
- **Fragments and wrong sequences.** Partial or misannotated sequences produce odd placements and long branches. Use the checks in step 1.
- **Too little information.** Very similar sequences or short alignments give many weakly supported branches. That is a true limitation of the data, not of the program.

## Changing the look

Everything in this section is in the options panel of the Tree page, in the categories *Layout*, *Look*, *Colours and groups*, *Data beside the tree*, *Alignment beside the tree* and *Export and styles*.

### Layout

- **Rectangular**: the standard layout; best for reading names and for data columns and the alignment window.
- **Circular**: fits many sequences in a square.
- **Half circle**: the root at the bottom centre and tips on an arc; an elegant overview for posters and talks.
- **Unrooted**: shows relationships without a root. Names that would overlap are fanned out with dotted leader lines.

**Branch lengths / Cladogram** switches between true branch lengths and lined-up tips. **Straight / Curved** sets the shape of the branches; *Midpoint root*, *Ladderize* and *Rooting* are here too.

### Style and colour

- **Style**: *Publication* (black on white, coloured bands), *Presentation* (thicker, coloured branches) or *Dark*.
- **Clade shading** (in *Colours and groups*): *Bands* shade a coloured clade from its node to the names; *Wedges* shade it from the root outwards.
- **Names**: untick to hide the names and show small dots instead (hover a dot to see the name).
- **Palette** (in *Colours and groups*): 24 colour sets for groups, in three kinds; see *Colour palettes* below. Clade colours made from groups follow the palette.
- **Elegant look** applies a half circle, curved branches, coloured wedges, a cladogram and no names in one click; **Classic look** goes back to a rectangular tree with branch lengths and names.
- **Italic species**, **Line up names** and **Text** size do what they say.

### Colour palettes

**Palette** (in *Colours and groups*) sets the colours of groups, taxonomy, colour strips and protein domains. The strip under the menu shows the colours in the order the groups get them (the order in which the groups first appear in your table). Groups beyond the last colour are grey and listed as "other". Colours you picked yourself for a clade or a name stay as they are.

| Kind | Palettes (number of colours) | Good for |
|---|---|---|
| Colour-blind safe | Okabe–Ito (the default, 12), Tol Bright (6), Tol Muted (9), Tol Light (8, pale), Viridis and Cividis (ordered) | Papers and posters: readers with colour-vision deficiency can still tell the groups apart |
| Journal styles | Nature style (NPG, 10), Science style (AAAS, 9), NEJM style (8), Lancet style (7), JAMA style (7), JCO style (10), BMJ (9), Frontiers (10) | Matching the look of figures in these journals |
| Charts and slides | Tableau 10 (the default of matplotlib and D3, 10), Tableau 20 (19), ColorBrewer Set1 (9), Set2 (7), Dark2 (8) and Paired (12), Office 2023 and later (6), Office 2013–2022 (6), Observable 10, Vibrant (10) | Matching charts made in Python, R, Excel or PowerPoint |

- **Okabe–Ito**: the first six colours are from Okabe and Ito's colour-universal design, the next six from Paul Tol's *Muted* set. The *Tol* sets are Paul Tol's colour-blind safe sets.
- **Viridis** and **Cividis** go from dark to light and are spread evenly over however many groups there are (up to 12). They suit groups with a natural order, such as years or sites along a gradient. The palest yellow end is left out so that coloured names stay readable.
- **Journal styles** are the colour sets collected in the ggsci package for R (Nan Xiao), inspired by figures in these journals; the journals do not require them.
- **Left out on purpose**: greys that look like the "other" grey, and near-black, which looks like the branches and disappears on a dark background.
- **Tip**: with many groups, choose a palette with enough colours (Okabe–Ito, Paired or Tableau 20), or colour by a higher rank (for example family instead of genus). Pale sets (*Tol Light*, *Set2*) work well as clade shading but make coloured names harder to read.

### Clades

- **Colour clades by group** colours every largest clade whose sequences all belong to one group and names the biggest clade of each group. If all sequences share a higher group (for example the domain *Bacteria*), that name is written under the root of the half circle.
- **Clade names are kept apart.** In the circular and half-circle layouts the names are written outside their coloured arcs. When small neighbouring clades leave too little room, their names move apart along the ring and a thin line joins each name to its arc; if the ring is very crowded, a name moves one line further out. In the rectangular layout, names that would touch are spread up and down. A named clade inside another named clade gets its own arc or bracket, one step further out.
- **Click a node** to colour a clade, name it, collapse it into a triangle, swap its branches or root the tree there. Click the root to *Name the root*. Click a name to colour that name.
- **Collapse clades by group** (shown when there is a groups table) folds every largest clade whose sequences all belong to one group into a triangle named after the group, with the number of sequences, for example *Rhizobium (45)*. It uses the column chosen in *Colour by*. Click a triangle to open it again; **Expand all** opens them all.
- **Open this clade in a new session** (click a node) copies the sequences of that clade into a new session tab, with their part of the alignment (columns that are gaps in all of them are removed), the clade as a ready-made tree, and the groups table, marks and settings. Use it to look at one group more closely, or to rebuild its tree with more care.
- **Leave out of the next alignment** (click a name or a node) unticks those sequences on the Sequences page; align again to make a tree without them. **Remove from this tree** removes them from the tree shown only; the alignment and the other trees keep them.
- **Remove clade colours** clears all clade colours and names. **Undo** reverses any tree edit.

### Marking sequences of interest

Marks make your own sequences, type strains or reference proteins easy to find:

- Click a name, or a node to mark all sequences of a clade, and choose a symbol in the *Mark* row of the menu. **+** makes a new kind of mark, for example *This study*. You can also mark all sequences that match a filter (*Mark these…*).
- **Marked sequences** (Tree page) lists your marks: change the symbol (star, circle, square, triangle or diamond), the colour and the name shown in the legend, make the names of marked sequences **bold** (*B*), or delete a mark.
- Marked sequences have a symbol at their tip (also when names are hidden) and in the sequence table, and get their own legend entry. They are always kept when you remove near-duplicates, and the iTOL files include them.

### Data next to the tree

- **Data beside the tree**: show groups as colour strips (rings in circular layouts) and numbers (length, GC content, gaps, or any number column from your table) as bars or heatmaps.
- **Alignment beside the tree** (rectangular layout): shows a window of the alignment next to the names, for example around a saved motif.
- **Find sequences**: type part of a name to highlight matching tips.
- **Zoom** with the buttons or Ctrl + mouse wheel; drag to move; the minimap shows where you are. Hover a name to trace its path to the root.
- **Saved styles** (in *Export and styles*) store the current look under a name and apply it to other trees and sessions.

## Protein domains

**Protein domains** (Tree page, *Data beside the tree*) draws a diagram of every protein beside the tree, in the rectangular layout: a grey line for the protein and coloured boxes for its Pfam domains, one colour per domain family, with a legend. It shows at a glance which clades share a domain architecture, for example which penicillin-binding proteins have an extra C-terminal domain.

How it works: PhyloSense calculates a checksum (CRC64) of each protein and looks it up in UniParc, UniProt's archive of all known protein sequences, which returns the Pfam domains of exactly that sequence. Only the checksums are sent. Proteins that are not in UniProt (for example new sequences from your own genomes) get no diagram; the message says how many were found. Protein-coding DNA is translated first. Hover a box to see the domain and its positions, and use the *Data beside the tree* category to show or hide the diagrams.

## Ancestral residues

**Ancestral residues** estimates which residue most probably sat at chosen positions in each ancestor (each inner node) of the tree.

1. Choose the **positions**: a saved motif (for example the SxxK active-site motif of penicillin-binding proteins) or positions you type. Typed positions are alignment columns, or positions in a sequence when the alignment is numbered by that sequence (*Number by* on the Alignment page). Up to 40 positions at a time.
2. Click **Reconstruct**. IQ-TREE keeps the topology of the tree, re-estimates its branch lengths and model parameters, and calculates for every inner node the probability of each residue at each position (empirical Bayesian reconstruction; Yang, Kumar & Nei 1995). For IQ-TREE trees the model of the tree is used; for the other methods LG+G4 (proteins) or GTR+F+G4 (DNA), or the FastTree model.
3. The residues appear at the inner nodes, by default only **where they change** (at the deepest nodes and wherever a node differs from the node before it), which marks the branches on which substitutions happened. Choose *at every inner node* to see all of them.

The colour gives the confidence: dark when the probability is at least 0.95 at every chosen position, orange for 0.70–0.95, red below 0.70. Hover a node to see the most likely residue at each position with its probability, and the second most likely one when the first is below 0.95. **Download CSV** saves the table for all nodes.

How to read it: the reconstruction depends on the tree and the model. Probabilities below about 0.7 mean that two or more residues are nearly equally likely, often at variable positions or deep nodes. Which node is the common ancestor of all depends on the root, so place the root with an outgroup when the deep ancestors matter. Gaps count as missing data, so a node can show a residue at a position where some of its descendants have a gap.

## Comparing two trees

Do FastTree and IQ-TREE agree? Does a gene tree follow the species tree? **Compare two trees…** (Tree page, *Compare and tables*) draws a **tanglegram**: the two trees face to face, with lines joining the same sequence, or the same organism, in both.

- **Left tree** and **Right tree** can be any tree of any open session, so you can compare the trees of two genes kept in two sessions.
- **Join**: *the same sequences (names)* joins tips with the same name. *The same organisms* joins tips from the same species (known from *Get taxonomy*, from a groups table with an *Organism* column, or from a name that starts with *Genus species*); use it to compare trees of two different genes.
- **Turn branches to reduce crossing lines** rotates branches in both trees so that fewer lines cross. Rotating a branch does not change a tree. The number of crossing lines before and after is shown; the lines that still cross mark where the trees disagree.
- **Branch lengths**, **Names** and **Colour the lines by group** change the drawing. Save it as SVG or PNG (300 dpi), or add it to a multi-panel figure.

The **Robinson–Foulds distance** is the number of groupings (splits: the two sets of tips that one branch separates) found in only one of the two trees. 0 means the same branching order; the largest possible value is 2 × (number of tips − 3), shown with the percentage of it reached. PhyloSense compares the trees unrooted and uses only the tips found exactly once in both trees. Branch lengths and support values are not used, so check the support of the branches that differ: a difference in a poorly supported part of a tree means less than one in a well-supported part.

## Identity table

The **identity table** (Tree page, *Compare and tables*; Alignment page, *Download*) shows the percentage of identical residues for every pair of aligned sequences as a heatmap: the darker the cell, the more identical the pair.

- Identity = identical positions ÷ positions where both sequences have a residue (positions with a gap in either sequence are left out).
- **Order**: like the tree shown, so that clades appear as dark blocks along the diagonal, or as in the alignment.
- **Colours from** the lowest identity (rounded down to 5%), or from 0, 50 or 70%. **Numbers** writes the values in the cells when they fit. Pairs that share no aligned position are grey.
- The line above the table gives the lowest, highest and mean identity between pairs. **CSV** (opens in Excel), **SVG** and **PNG** (300 dpi) save the table.

## Figures and export

**Figure for a paper…** (in *Export and styles*) prepares a publication figure. Choose the width (one journal column 85 mm, 1.5 columns 120 mm, two columns 175 mm, or custom), the font and the text size in points, and whether to show the legend and the scale bar. The preview shows the result at that size. Save as **SVG** (editable in Inkscape, Illustrator or Affinity Designer), **PDF**, or **PNG** at 300 or 600 dpi. The figure follows the tree view (layout, style, colours, support marks, data columns and the alignment window).

Other exports: **SVG** and **PNG** of the current view, **Print / PDF**, and **Newick** (the tree as text with your names, for iTOL, FigTree, R or Python). The alignment page downloads the full and the trimmed alignment as FASTA.

**Multi-panel figure…** puts two to four panels in one figure with panel letters: any trees of the session, the identity table (in tree order) and the last tree comparison. Choose the arrangement (side by side, one above the other, or 2 × 2), the width (85, 120 or 175 mm), the letters (A, a, (a) or none), the font, the text size and whether to show legends (each tree's legend goes under it). The line under the preview tells you when a panel had to be shrunk to fit its space, which makes its text smaller than the size chosen; a wider figure or another arrangement avoids that. Save as SVG, PDF, or PNG at 300 or 600 dpi.

**FigTree (NEXUS)** saves the tree shown with its colours for FigTree: coloured names (your own colours or the group colours), coloured clades (as branch colours), and clade names and support values as node attributes.

**iTOL files** saves a .zip for the Interactive Tree Of Life (itol.embl.de): the tree, with simple ids, and annotation files for the names, the coloured clades (as coloured ranges), name colours and bold names, the groups as a colour strip with a legend, and the marks as symbols. Upload the tree in iTOL, then drag the files onto it; the README in the .zip explains each file.

**Methods report (PDF)** writes a summary of how the tree was made, for your notes or the methods of a paper: the sequences and their sources, the list of steps (searches, BLAST settings, filters, near-duplicates), the alignment (program, method, size, trimming), the tree (method, model, support, run time and command), the program versions, the references of the programs and models used (from *How to cite*), and the tree as shown.

**Results (.zip)…** (the *Results* button at the top, or *Export and styles*) saves everything in one file, sorted into folders. Tick what to include; PhyloSense remembers your choice.

- *Sequences*: all sequences and the selected ones (FASTA); the sequence table (CSV with names, lengths, accessions, organisms, groups and taxonomy, marks and checks).
- *Searches and BLAST*: the hits of the last ten searches and BLAST runs (CSV, with identity, coverage and E-values for BLAST).
- *Alignment*: FASTA, the trimmed alignment used for trees (FASTA and PHYLIP), the identity table (CSV) and an overview picture of the whole alignment.
- *Trees*: the tree shown as Newick and for FigTree, the iTOL files, all trees of the session, and the IQ-TREE reports and logs.
- *Figures and report*: the tree figure (SVG, and PNG at 300 dpi, with the *Figure for a paper* settings; very tall trees get a lower resolution, because browsers cannot make larger pictures), the methods report and the session file.

A README.txt in the .zip describes the files.

## Sessions, autosave and installing

- **Save** stores everything of the session you are in (sequences, groups table, alignment, all trees, colours, marks, filters, domains, ancestral residues, the list of steps and the build settings) in one file. The first time, PhyloSense asks which kind of file to make:

| File | Size | How it opens |
|---|---|---|
| **Session file** (`.phylosense`) | Small (usually tens of kilobytes) | With **Open…** or by dropping it on the page; with a double-click once PhyloSense is installed as an app |
| **Double-click file** (`.html`) | About 4 MB, because it holds a copy of PhyloSense | With a double-click on any computer: it opens in the web browser with your session, without installing anything. Also with **Open…** or by dropping it on the page |

- The double-click file is handy for sending a tree to a colleague or keeping a finished project together with the program version that made it. After the first time, **Save** (Ctrl+S) updates the same file and **Save as…** (Ctrl+Shift+S) makes a copy under a new name, or in the other kind. Browsers that cannot write files directly (such as Firefox) download the file instead. A dot next to *Save* and on the session's tab means there are unsaved changes.
- **Updating a double-click file.** When you open a double-click file, the browser shows the session but cannot write to that file on its own. The first **Save** asks where to save and suggests the same file name: choose the same file to update it.
- **Open…** (Ctrl+O) opens a `.phylosense` session, a double-click `.html` file, or a `.json` project from PhyloSense 2.0 or Cladex, in a new tab; you can also drop the files on the page. If that session is already open, PhyloSense asks before opening a second copy. **+** starts an empty session.
- **Autosave.** A few seconds after every change, PhyloSense also keeps a copy of each open session in this browser. The Home screen lists the last ten under **Recent sessions**; click one to carry on. This copy is a safety net, not a backup: it stays in this browser profile only and disappears when the browser data are cleared, so save important work to a file.
- **Home screen.** Click the PhyloSense logo to see it at any time; nothing is lost.
- **Install as an app.** Open the online version (neyraz.github.io/PhyloSense) in Edge or Chrome and click **Install** (on the Home screen or in the address bar). PhyloSense then has its own window and Start-menu entry, works offline, and can open `.phylosense`, FASTA and tree files that you double-click (the browser asks for your permission the first time); a session you double-click opens in a new tab of the open PhyloSense window. The single `PhyloSense.html` file works offline too, but browsers install apps only from a web site.
- **Light or dark.** The theme button at the top right switches with one click; right-click it to follow your computer's setting again.
- **Offline**: once the page has loaded, aligning and tree building work without internet.
- **Size**: a few hundred sequences of typical gene or protein length work well. Each IQ-TREE search runs on one processor core in the browser, so very large sets take long; use FastTree for them.
- **Network use**: only *Search*, *Fetch* and *Get taxonomy* (UniProt, rest.uniprot.org; NCBI, eutils.ncbi.nlm.nih.gov), *BLAST* (EMBL-EBI, www.ebi.ac.uk) and *Protein domains* (UniProt) connect to the internet.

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
- **Ancestral reconstruction**: Yang Z, Kumar S, Nei M (1995) A new method of inference of ancestral nucleotide and amino acid sequences. *Genetics* 141(4):1641–1650. doi:10.1093/genetics/141.4.1641
- **BLAST+**: Camacho C, Coulouris G, Avagyan V, Ma N, Papadopoulos J, Bealer K, Madden TL (2009) BLAST+: architecture and applications. *BMC Bioinformatics* 10:421. doi:10.1186/1471-2105-10-421
- **EMBL-EBI Job Dispatcher** (runs BLAST): Madeira F, Madhusoodanan N, Lee J, Eusebi A, Niewielska A, Tivey ARN, Lopez R, Butcher S (2024) The EMBL-EBI Job Dispatcher sequence analysis tools framework in 2024. *Nucleic Acids Res* 52(W1):W521–W525. doi:10.1093/nar/gkae241
- **Pfam** (protein domains): Paysan-Lafosse T, Andreeva A, Blum M, et al. (2025) The Pfam protein families database: embracing AI/ML. *Nucleic Acids Res* 53(D1):D523–D534. doi:10.1093/nar/gkae997
- **UniProt** (sequences, taxonomy, UniParc): The UniProt Consortium (2025) UniProt: the Universal Protein Knowledgebase in 2025. *Nucleic Acids Res* 53(D1):D609–D617. doi:10.1093/nar/gkae1010
- **CD-HIT** (the identity used to find near-duplicates; PhyloSense uses the same rule, not the CD-HIT program): Li W, Godzik A (2006) Cd-hit: a fast program for clustering and comparing large sets of protein or nucleotide sequences. *Bioinformatics* 22(13):1658–1659. doi:10.1093/bioinformatics/btl158
- **Robinson–Foulds distance**: Robinson DF, Foulds LR (1981) Comparison of phylogenetic trees. *Math Biosci* 53(1–2):131–147. doi:10.1016/0025-5564(81)90043-2
- **iTOL** (if you finish your figure there): Letunic I, Bork P (2024) Interactive Tree of Life (iTOL) v6: recent updates to the phylogenetic tree display and annotation tool. *Nucleic Acids Res* 52(W1):W78–W82. doi:10.1093/nar/gkae268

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
- **Ancestral reconstruction**: estimating the residues of ancestors (inner nodes) from the tree, the model and the present-day sequences.
- **Bootstrap**: repeating the analysis on resampled alignment columns; the support of a clade is the percentage of repeats that recover it.
- **Clade**: an ancestor and all its descendants (a monophyletic group).
- **Cladogram**: a tree drawn without branch lengths; only the grouping is shown.
- **Domain (Pfam)**: a conserved part of a protein with its own fold and often its own function; Pfam groups domains into families.
- **E-value**: in BLAST, the number of hits at least this good expected by chance in a database of this size; smaller is more significant.
- **Gamma (+G)**: lets some sites evolve faster than others, which is almost always the case.
- **Identity (pairwise)**: the percentage of aligned positions at which two sequences have the same residue.
- **Homolog / ortholog / paralog**: homologs share an ancestor; orthologs were separated by a speciation, paralogs by a gene duplication.
- **Log-likelihood**: how probable the data are under a tree and model; higher (closer to zero) is better for the same data.
- **Model (substitution model)**: the rules for how residues change over time, such as LG for proteins or GTR for DNA.
- **Newick**: the standard text format for trees, for example `((A:0.1,B:0.2):0.05,C:0.3);`.
- **Outgroup**: sequences known to lie outside the group of interest, used to place the root.
- **Near-duplicates**: sequences so similar (for example 95% identical or more) that keeping one of them is enough for the tree.
- **Polytomy**: a node with more than two branches; an unresolved part of the tree.
- **Robinson–Foulds distance**: the number of splits found in only one of two trees; 0 means the same branching order.
- **Root**: the common ancestor of all sequences in the tree.
- **SH-aLRT / SH-like support**: fast tests of whether a branch is better than its nearest alternatives.
- **Split**: the division of the tips into two sets by one branch of a tree.
- **Substitutions per site**: the unit of branch lengths; the estimated number of changes per alignment column.
- **Tanglegram**: two trees drawn face to face, with lines joining the same sequences or organisms.
