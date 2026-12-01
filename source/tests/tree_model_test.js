const T = require('../src/tree.js');
const fs = require('fs');
// split -> support map (unrooted splits, canonical: side without the alphabetically first leaf)
function splits(tree) {
  const all = T.leaves(tree).map((l) => l.name).sort(); const ref = all[0]; const m = new Map();
  (function walk(n) {
    if (!n.children.length) return new Set([n.name]);
    const s = new Set(); n.children.forEach((c) => walk(c).forEach((x) => s.add(x)));
    if (n !== tree && s.size > 1 && s.size < all.length - 1) {
      const side = s.has(ref) ? all.filter((x) => !s.has(x)) : [...s];
      const key = side.sort().join(',');
      if (n.support != null) m.set(key, n.support); else if (!m.has(key)) m.set(key, null);
    }
    return s;
  })(tree);
  return m;
}
const total = (t) => T.allNodes(t).reduce((s, n) => s + (+n.len || 0), 0);
const nwk = fs.readFileSync('/home/claude/bench/aPBP_protein.wasm_node.treefile', 'utf8');
let t = T.parseNewick(nwk);
const s0 = splits(t), L0 = total(t), n0 = T.leaves(t).length;
let ok = true;
const check = (label, tr) => {
  const s = splits(tr); let same = s.size === s0.size;
  for (const [k, v] of s0) { if (v != null && s.get(k) !== v) { same = false; console.log('  mismatch', label, k.slice(0, 40), v, s.get(k)); break; } }
  const r = { label, leaves: T.leaves(tr).length === n0, length: Math.abs(total(tr) - L0) < 1e-9, splits: same, rootKids: tr.children.length };
  if (!r.leaves || !r.length || !r.splits) ok = false;
  console.log(JSON.stringify(r));
};
check('parsed', t);
t = T.midpointRoot(t); check('midpoint', t);
// reroot on every edge in turn
const nodes = T.allNodes(t).filter((n) => n !== t);
for (let i = 0; i < nodes.length; i += 7) { t = T.reroot(t, nodes[i], (+nodes[i].len || 0) * 0.3); }
check('after many reroots', t);
t = T.midpointRoot(t); check('midpoint again', t);
T.ladderize(t); check('ladderized', t);
// Newick round trip
const back = T.parseNewick(T.toNewick(t)); check('newick round trip', back);
// render both layouts
for (const layout of ['rect', 'circular']) {
  const r = T.render(t, { layout, showSupport: true, width: 900, labelOf: (n) => n.name });
  console.log(layout, 'svg chars', r.svg.length, 'indexed nodes', r.index.length);
}
console.log(ok ? 'ALL OK' : 'PROBLEMS');
