// test data for v23.py: a tree with genera of very different sizes (like a Rhizobiaceae tree) and a genus table
const fs = require('fs');
const TK = require('../src/tree.js');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sub(names) {
  if (names.length === 1) return { name: names[0], len: 0.05 + rnd() * 0.1, support: null, children: [] };
  const k = 1 + Math.floor(rnd() * (names.length - 1));
  return { name: '', len: 0.02 + rnd() * 0.08, support: String(Math.round(50 + rnd() * 50)), children: [sub(names.slice(0, k)), sub(names.slice(k))] };
}
const genera = [['Agrobacterium', 28], ['Xaviernesmea', 2], ['Mycoplana', 3], ['Shinella', 12], ['Ensifer', 7], ['Sinorhizobium', 22], ['Affinirhizobium', 3], ['Pseudorhizobium', 2], ['Allorhizobium', 3], ['Neorhizobium', 6], ['Arminella', 8], ['Martinezella', 14], ['Rhizobium', 45]];
const rows = [['name', 'genus', 'family']];
const clades = genera.map(([g, k], i) => sub(Array.from({ length: k }, (_, j) => { const n = `A0A${(i * 97 + j * 13).toString(36).toUpperCase()}X_${g}_sp${j}`; rows.push([n, g, 'Rhizobiaceae']); return n; })));
function join(list) { if (list.length === 1) return list[0]; const k = Math.ceil(list.length / 2); return { name: '', len: 0.03, support: '90', children: [join(list.slice(0, k)), join(list.slice(k))] }; }
const tree = join(clades);
fs.writeFileSync(__dirname + '/out/v23.nwk', TK.toNewick(tree));
fs.writeFileSync(__dirname + '/out/v23_groups.csv', rows.map((r) => r.join(',')).join('\n'));
console.log('tips', rows.length - 1);
