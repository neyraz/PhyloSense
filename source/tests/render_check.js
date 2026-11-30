const T = require('../src/tree.js'); const fs = require('fs');
let t = T.midpointRoot(T.parseNewick(fs.readFileSync('/home/claude/bench/aPBP_protein.wasm_node.treefile', 'utf8')));
T.ladderize(t);
// collapse the Neisseria clade and colour the PBP1B clade to test those paths
const find = (pred) => T.allNodes(t).find(pred);
const neis = find((n) => n.children.length && T.leaves(n).every((l) => /^PBP1A_N/.test(l.name)) && T.leaves(n).length === 7);
if (neis) { neis.collapsed = true; neis.cladeLabel = 'Neisseria PBP1A'; }
const b = find((n) => n.children.length && T.leaves(n).length === 5 && T.leaves(n).every((l) => /^PBP1B/.test(l.name)));
if (b) b.color = '#c0392b';
const tipColor = (n) => (/Mxanth/.test(n.name) ? '#1f6fb2' : null);
const legend = [{ label: 'Myxococcus xanthus', color: '#1f6fb2' }];
for (const layout of ['rect', 'circular']) {
  const r = T.render(t, { layout, showSupport: true, supportMin: 95, width: 1000, fontSize: 12, labelOf: (n) => n.name, tipColor, legend, legendTitle: 'Organism', highlight: (n) => /Vchole/.test(n.name) });
  fs.writeFileSync(`/home/claude/treeapp/tests/${layout}.html`, `<html><body style="margin:0">${r.svg}</body></html>`);
}
console.log('collapsed:', !!neis, 'coloured:', !!b);
