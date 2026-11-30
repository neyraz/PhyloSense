// Edge cases for the 2.0 drawing options: tiny and big trees, every layout and option combination.
const T = require('../src/tree.js'), fs = require('fs');
const big = T.parseNewick(fs.readFileSync(__dirname + '/big300.nwk', 'utf8'));
const pbp = T.ladderize(T.midpointRoot(T.parseNewick(fs.readFileSync('/home/claude/fasttree-test/nat_pbp_trim_fasta_-lg_-gamma.nwk', 'utf8'))));
const trees = { one: T.parseNewick('(A:0.1);'), two: T.parseNewick('(A:0.1,B:0.2);'), three: T.parseNewick('((A:0.1,B:0.2)90:0.05,C:0.3);'), pbp, big };
// a collapsed clade and a named clade in the PBP tree
const p = T.parentMap(pbp), lv = T.leaves(pbp);
const cl = p.get(p.get(lv.find((l) => l.name.includes('Rconor')))); cl.collapsed = true;
const nm = p.get(p.get(lv.find((l) => l.name.includes('Spneum')))); nm.cladeLabel = 'Bacillota'; nm.color = '#E69F00';
let n = 0, bad = 0;
const t0 = Date.now();
for (const [tn, t] of Object.entries(trees))
  for (const layout of ['rect', 'circular', 'half', 'unrooted'])
    for (const curved of [false, true]) for (const names of [true, false]) for (const phylogram of [true, false]) for (const cladeFill of ['band', 'wedge']) {
      let r;
      try { r = T.render(t, { layout, curved, names, phylogram, cladeFill, width: 900, support: 'dots', rootName: 'Bacteria', columns: [{ type: 'strip', title: 'G', color: () => '#0072B2' }] }); }
      catch (e) { bad++; console.log('THROW', tn, layout, curved, names, phylogram, cladeFill, e.message); continue; }
      n++;
      const okNum = !/NaN|Infinity|undefined/.test(r.svg) && isFinite(r.width) && isFinite(r.height) && r.width > 0 && r.height > 0;
      const tipsDrawn = (r.svg.match(/class="tip[ "]/g) || []).length + (r.svg.match(/class="tipdot"/g) || []).length;
      if (!okNum || !tipsDrawn) { bad++; console.log('BAD', tn, layout, curved, names, phylogram, cladeFill, okNum, tipsDrawn); }
      // path to the root works for a leaf
      const leaf = T.leaves(t)[0];
      try { const d = r.pathToRoot(leaf); if (d && /NaN/.test(d)) { bad++; console.log('PATH NaN', tn, layout); } } catch (e) { bad++; console.log('PATH THROW', tn, layout, e.message); }
    }
// cladogram: every tip at the same distance from the root (rectangular)
const rc = T.render(pbp, { layout: 'rect', phylogram: false, width: 900 });
const xs = [...rc.svg.matchAll(/<text x="([\d.]+)"[^>]*class="tip/g)].map((m) => +m[1]);
const aligned = Math.max(...xs) - Math.min(...xs) < 0.6;
// half circle and circular fit the requested width (within 2 px)
const fit = ['circular', 'half'].map((layout) => T.render(pbp, { layout, width: 800, names: true }).width);
console.log(JSON.stringify({ renders: n, problems: bad, cladogram_tips_aligned: aligned, widths_at_800: fit.map(Math.round), ms: Date.now() - t0 }));
if (bad || !aligned || fit.some((w) => Math.abs(w - 800) > 2)) process.exit(1);
