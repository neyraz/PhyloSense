# Reference NJ from Biopython on the SAME distance matrix; compare topology + branch lengths
import json, io
from Bio.Phylo.TreeConstruction import DistanceMatrix, DistanceTreeConstructor
from Bio import Phylo
m = json.load(open('nj_matrix.json')); ids, rows = m['ids'], m['rows']
lower = [[rows[i][j] for j in range(i + 1)] for i in range(len(ids))]
tree = DistanceTreeConstructor().nj(DistanceMatrix(ids, lower))
for c in tree.find_clades():
    if not c.is_terminal(): c.name = None
buf = io.StringIO(); Phylo.write(tree, buf, 'newick'); open('nj_bio.nwk', 'w').write(buf.getvalue())
