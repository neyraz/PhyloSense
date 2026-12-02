/* CompareKit – comparing trees and sequences (no app state; trees are { name, len, support, children }):
 *   prune(tree, keep)                   -> copy of the tree with only the leaves whose name is in the Set `keep`
 *   rf(treeA, treeB, keyA, keyB)        -> Robinson–Foulds distance on the leaves both trees share (matched by key)
 *   untangle(treeA, treeB, keyA, keyB)  -> rotates branches of copies of both trees so the lines between them cross less
 *   tanglegram(a, b, opts)              -> SVG of two trees facing each other, with lines joining the matching leaves
 *   identityMatrix(rows, onProgress)    -> pairwise identity (%) of aligned sequences
 *   heatmapSVG(names, m, opts)          -> SVG of a square identity table
 *   nearDuplicates(items, opts)         -> greedy clusters of sequences at a minimum identity (like CD-HIT)
 */
(function (root) {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PT = (v) => Math.round(v * 100) / 100;
  const leaves = (n, out = []) => { if (!n.children || !n.children.length) out.push(n); else n.children.forEach((c) => leaves(c, out)); return out; };
  const clone = (t) => JSON.parse(JSON.stringify(t, (k, v) => (k.startsWith('_') ? undefined : v)));
  const tick = () => new Promise((r) => setTimeout(r, 0));

  // ---------- pruning ----------
  function prune(tree, keep) {
    const t = clone(tree);
    function walk(n) {
      if (!n.children.length) return keep.has(n.name) ? n : null;
      n.children = n.children.map(walk).filter(Boolean);
      if (!n.children.length) return null;
      if (n.children.length === 1) {                 // a node left with one child disappears; its branch joins the child's
        const c = n.children[0];
        c.len = (+c.len || 0) + (+n.len || 0);
        if (n.cladeLabel && !c.cladeLabel && c.children.length) c.cladeLabel = n.cladeLabel;
        return c;
      }
      return n;
    }
    const r = walk(t);
    if (r) r.len = 0;
    return r;
  }

  // ---------- Robinson–Foulds distance ----------
  // keys: leaf -> matching key (for example the sequence name or the organism). Leaves whose key is missing or not unique
  // in its own tree are left out of the comparison.
  function uniqueKeys(tree, keyOf) {
    const count = new Map(), first = new Map();
    for (const l of leaves(tree)) { const k = keyOf(l); if (k == null || k === '') continue; count.set(k, (count.get(k) || 0) + 1); if (!first.has(k)) first.set(k, l); }
    const out = new Map();
    for (const [k, c] of count) if (c === 1) out.set(k, first.get(k));
    return out;                                       // key -> leaf
  }
  function splitsOf(tree, keyOf, index) {           // the non-trivial bipartitions, as text keys
    const n = index.size, words = Math.ceil(n / 32), out = new Set();
    function walk(node) {
      if (!node.children.length) { const b = new Uint32Array(words), i = index.get(keyOf(node)); if (i != null) b[i >> 5] |= 1 << (i & 31); return b; }
      const b = new Uint32Array(words);
      for (const c of node.children) { const cb = walk(c); for (let w = 0; w < words; w++) b[w] |= cb[w]; }
      if (node !== tree) {
        let size = 0; for (let w = 0; w < words; w++) { let x = b[w]; while (x) { x &= x - 1; size++; } }
        if (size >= 2 && size <= n - 2) {
          const flip = b[0] & 1;                      // the side without leaf 0 names the split
          out.add(Array.from(b, (x, w) => { let v = flip ? ~x >>> 0 : x; if (w === words - 1 && n % 32) v &= (2 ** (n % 32)) - 1; return v.toString(36); }).join('.'));
        }
      }
      return b;
    }
    walk(tree);
    return out;
  }
  function rf(treeA, treeB, keyA, keyB) {
    const ua = uniqueKeys(treeA, keyA), ub = uniqueKeys(treeB, keyB);
    const shared = [...ua.keys()].filter((k) => ub.has(k)).sort();
    const res = { shared: shared.length, onlyA: [...ua.keys()].filter((k) => !ub.has(k)), onlyB: [...ub.keys()].filter((k) => !ua.has(k)), rf: 0, max: 0, norm: 0, sameA: 0, sameB: 0, splitsA: 0, splitsB: 0 };
    if (shared.length < 4) return Object.assign(res, { rf: null, norm: null });
    const keepA = new Set(shared.map((k) => ua.get(k).name)), keepB = new Set(shared.map((k) => ub.get(k).name));
    const pa = prune(treeA, keepA), pb = prune(treeB, keepB), index = new Map(shared.map((k, i) => [k, i]));
    const sa = splitsOf(pa, keyA, index), sb = splitsOf(pb, keyB, index);
    let common = 0; for (const s of sa) if (sb.has(s)) common++;
    res.splitsA = sa.size; res.splitsB = sb.size; res.common = common;
    res.rf = sa.size - common + sb.size - common;
    res.max = 2 * (shared.length - 3);
    res.norm = res.max ? res.rf / res.max : 0;
    return res;
  }

  // ---------- untangling: rotate branches so that matching leaves sit at similar heights ----------
  function order(tree) { return leaves(tree); }
  function crossings(pairs) {                       // pairs [ia, ib]: number of crossing lines (inversions)
    const p = pairs.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[1]);
    let count = 0;
    (function sort(a) {
      if (a.length < 2) return a;
      const m = a.length >> 1, l = sort(a.slice(0, m)), r = sort(a.slice(m));
      let i = 0, j = 0, k = 0;
      while (i < l.length && j < r.length) { if (l[i] <= r[j]) a[k++] = l[i++]; else { a[k++] = r[j++]; count += l.length - i; } }
      while (i < l.length) a[k++] = l[i++];
      while (j < r.length) a[k++] = r[j++];
      return a;
    })(p);
    return count;
  }
  function matchPairs(ta, tb, keyA, keyB) {         // all pairs of leaves with the same key (one leaf may have several partners)
    const la = order(ta), lb = order(tb), byKey = new Map(), pairs = [];
    lb.forEach((l, j) => { const k = keyB(l); if (k == null || k === '') return; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(j); });
    la.forEach((l, i) => { const k = keyA(l); for (const j of (k != null && byKey.get(k)) || []) pairs.push([i, j]); });
    return pairs;
  }
  // sort the children of every node by the mean position of the partners of their leaves (barycentre heuristic)
  function reorder(tree, keyOf, partnerPos) {
    (function walk(n) {
      if (!n.children.length) { const ps = partnerPos.get(keyOf(n)); n._b = ps && ps.length ? ps.reduce((a, x) => a + x, 0) / ps.length : null; n._k = ps ? ps.length : 0; return; }
      n.children.forEach(walk);
      let s = 0, k = 0;
      for (const c of n.children) if (c._b != null) { s += c._b * c._k; k += c._k; }
      const idx = new Map(n.children.map((c, i) => [c, i]));
      n.children.sort((p, q) => (p._b == null || q._b == null ? idx.get(p) - idx.get(q) : p._b - q._b));
      n._b = k ? s / k : null; n._k = k;
    })(tree);
    (function clean(n) { delete n._b; delete n._k; n.children.forEach(clean); })(tree);
  }
  function untangle(treeA, treeB, keyA, keyB, opts = {}) {
    let a = clone(treeA), b = clone(treeB);
    const positions = (t, keyOf) => { const m = new Map(); order(t).forEach((l, i) => { const k = keyOf(l); if (k == null || k === '') return; if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return m; };
    let best = { a: clone(a), b: clone(b), x: crossings(matchPairs(a, b, keyA, keyB)) };
    const rounds = opts.rounds || 4;
    for (let r = 0; r < rounds && best.x > 0; r++) {
      reorder(b, keyB, positions(a, keyA));
      let x = crossings(matchPairs(a, b, keyA, keyB));
      if (x < best.x) best = { a: clone(a), b: clone(b), x };
      if (opts.fixLeft) continue;
      reorder(a, keyA, positions(b, keyB));
      x = crossings(matchPairs(a, b, keyA, keyB));
      if (x < best.x) best = { a: clone(a), b: clone(b), x };
    }
    best.before = crossings(matchPairs(treeA, treeB, keyA, keyB));
    return best;                                     // { a, b, x: crossings after, before }
  }

  // ---------- tanglegram picture ----------
  // a, b: { tree, label(leaf), key(leaf), title }; opts: width, fontSize, fontFamily, phylo, names, italic, colorOf(key) -> line colour,
  // labelColor(leaf, side), theme { bg, ink, muted, faint, line }
  function tanglegram(a, b, opts = {}) {
    const fs = opts.fontSize || 11, family = opts.fontFamily || 'Arial, Helvetica, sans-serif', Wreq = Math.max(320, opts.width || 900);
    const th = Object.assign({ bg: '#ffffff', ink: '#1d1d1b', muted: '#6b6b66', faint: '#a8a8a2', line: '#9a9a94' }, opts.theme || {});
    const phylo = opts.phylo !== false, names = opts.names !== false, italic = opts.italic !== false;
    const la = leaves(a.tree), lb = leaves(b.tree);
    const rowH = Math.max(fs * 1.3, 6), n = Math.max(la.length, lb.length);
    const titleH = a.title || b.title ? fs * 2 : 0, top = 10 + titleH, H = top + n * rowH + (phylo ? 30 : 12);
    const charW = fs * 0.56;
    // names are measured in full (never cut into the space for the lines); if everything does not fit the width
    // asked for, the drawing is made wider and the caller scales it
    const maxLab = (ls, side) => (names ? Math.max(0, ...ls.map((l) => String(side.label(l)).length * charW)) : 0);
    const wA = maxLab(la, a), wB = maxLab(lb, b), pad = 10, side2 = names ? wA + wB + 20 : 8;
    const gap = Math.max(fs * 6, Math.min(Wreq * 0.16, fs * 12));            // room for the joining lines
    const tw = Math.max(fs * 5, (Wreq - 2 * pad - side2 - gap) / 2);
    const W = Math.max(Wreq, 2 * pad + 2 * tw + side2 + gap);
    const yA = (i) => top + (i + 0.5) * (n * rowH / la.length), yB = (i) => top + (i + 0.5) * (n * rowH / lb.length);
    const out = [];
    const depthOf = (t) => {                          // x position (0–1) of every node
      const d = new Map(); let max = 0, maxLv = 0;
      (function walk(nd, x, lv) { d.set(nd, [x, lv]); max = Math.max(max, x); maxLv = Math.max(maxLv, lv); for (const c of nd.children) walk(c, x + (phylo ? (+c.len || 0) : 1), lv + 1); })(t, 0, 0);
      const h = new Map();
      (function hh(nd) { const v = nd.children.length ? 1 + Math.max(...nd.children.map(hh)) : 0; h.set(nd, v); return v; })(t);
      const maxH = h.get(t) || 1;
      return (nd) => (phylo ? (max ? d.get(nd)[0] / max : 0) : 1 - h.get(nd) / maxH);
    };
    const yOf = new Map();
    function drawTree(side, ls, yFn, x0, dir) {       // dir 1: root on the left; -1: root on the right
      ls.forEach((l, i) => yOf.set(l, yFn(i)));
      (function setY(nd) { if (!nd.children.length) return yOf.get(nd); const ys = nd.children.map(setY); const y = (ys[0] + ys[ys.length - 1]) / 2; yOf.set(nd, y); return y; })(side.tree);
      const fx = depthOf(side.tree), X = (nd) => x0 + dir * fx(nd) * tw;
      (function draw(nd) {
        if (!nd.children.length) return;
        const x = X(nd), ys = nd.children.map((c) => yOf.get(c));
        out.push(`<path d="M${PT(x)} ${PT(Math.min(...ys))}V${PT(Math.max(...ys))}" stroke="${th.ink}" stroke-width="1" fill="none"/>`);
        for (const c of nd.children) { out.push(`<path d="M${PT(x)} ${PT(yOf.get(c))}H${PT(X(c))}" stroke="${th.ink}" stroke-width="1" fill="none"/>`); draw(c); }
      })(side.tree);
      return X;
    }
    if (a.title) out.push(`<text x="${PT(pad)}" y="${PT(10 + fs * 1.2)}" font-size="${PT(fs * 1.1)}" font-weight="600" fill="${th.ink}">${esc(a.title)}</text>`);
    if (b.title) out.push(`<text x="${PT(W - pad)}" y="${PT(10 + fs * 1.2)}" font-size="${PT(fs * 1.1)}" font-weight="600" fill="${th.ink}" text-anchor="end">${esc(b.title)}</text>`);
    const XA = drawTree(a, la, yA, pad, 1), XB = drawTree(b, lb, yB, W - pad, -1);
    const keysB = new Map();
    lb.forEach((l) => { const k = b.key(l); if (k == null || k === '') return; if (!keysB.has(k)) keysB.set(k, []); keysB.get(k).push(l); });
    const matchedA = new Set(), matchedB = new Set(), lines = [];
    for (const l of la) { const k = a.key(l); for (const m of (k != null && keysB.get(k)) || []) { matchedA.add(l); matchedB.add(m); lines.push([l, m, k]); } }
    const labX_A = (l) => XA(l) + 4, labX_B = (m) => XB(m) - 4;
    const lineX0 = pad + tw + (names ? wA + 10 : 4), lineX1 = W - pad - tw - (names ? wB + 10 : 4);
    // the lines between the trees (under the names)
    for (const [l, m, k] of lines) {
      const y0 = yOf.get(l), y1 = yOf.get(m), xa = names ? lineX0 : XA(l) + 2, xb = names ? lineX1 : XB(m) - 2, c = (opts.colorOf && opts.colorOf(k)) || th.line;
      if (names) out.push(`<path d="M${PT(XA(l) + 4 + String(a.label(l)).length * charW + 3)} ${PT(y0)}H${PT(xa)}" stroke="${th.faint}" stroke-width="0.6" stroke-dasharray="1 2" fill="none"/><path d="M${PT(xb)} ${PT(y1)}H${PT(XB(m) - 4 - String(b.label(m)).length * charW - 3)}" stroke="${th.faint}" stroke-width="0.6" stroke-dasharray="1 2" fill="none"/>`);
      const mx = (xa + xb) / 2;
      out.push(`<path d="M${PT(xa)} ${PT(y0)}C${PT(mx)} ${PT(y0)} ${PT(mx)} ${PT(y1)} ${PT(xb)} ${PT(y1)}" stroke="${c}" stroke-width="1.2" stroke-opacity="0.8" fill="none" class="tline"/>`);
    }
    const lab = (t, it) => (it ? italicName(t) : esc(t));
    if (names) {
      for (const l of la) out.push(`<text x="${PT(labX_A(l))}" y="${PT(yOf.get(l))}" font-size="${PT(fs)}" fill="${(opts.labelColor && opts.labelColor(l, 'a')) || (matchedA.has(l) ? th.ink : th.faint)}" dominant-baseline="central">${lab(a.label(l), italic)}</text>`);
      for (const m of lb) out.push(`<text x="${PT(labX_B(m))}" y="${PT(yOf.get(m))}" font-size="${PT(fs)}" fill="${(opts.labelColor && opts.labelColor(m, 'b')) || (matchedB.has(m) ? th.ink : th.faint)}" dominant-baseline="central" text-anchor="end">${lab(b.label(m), italic)}</text>`);
    }
    const bg = opts.background === false ? '' : `<rect width="100%" height="100%" fill="${th.bg}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" width="${Math.ceil(W)}" height="${Math.ceil(H)}" font-family="${esc(family)}">${bg}${out.join('')}</svg>`;
    return { svg, width: W, height: H, lines: lines.length };
  }
  function italicName(t) {                           // a leading binomial in italics
    const m = String(t).match(/^((?:[A-Z][a-z]+|[A-Z]\.)\s[a-z][a-z-]+)([\s\S]*)$/);
    return m ? `<tspan font-style="italic">${esc(m[1])}</tspan>${esc(m[2])}` : esc(t);
  }

  // ---------- pairwise identity of aligned sequences ----------
  // identity = identical positions / positions where both sequences have a residue (gaps in either are skipped)
  async function identityMatrix(rows, onProgress) {
    const n = rows.length, L = n ? rows[0].length : 0;
    const enc = rows.map((r) => { const a = new Uint8Array(L); for (let i = 0; i < L; i++) { const c = r.charCodeAt(i); a[i] = c === 45 || c === 46 ? 0 : (c >= 97 && c <= 122 ? c - 32 : c); } return a; });
    const id = new Float32Array(n * n), cmp = new Int32Array(n * n);
    let t0 = Date.now();
    for (let i = 0; i < n; i++) {
      id[i * n + i] = 100;
      const a = enc[i];
      let c0 = 0; for (let k = 0; k < L; k++) if (a[k]) c0++;
      cmp[i * n + i] = c0;
      for (let j = i + 1; j < n; j++) {
        const b = enc[j];
        let same = 0, both = 0;
        for (let k = 0; k < L; k++) { const x = a[k], y = b[k]; if (x && y) { both++; if (x === y) same++; } }
        const v = both ? 100 * same / both : 0;
        id[i * n + j] = id[j * n + i] = v; cmp[i * n + j] = cmp[j * n + i] = both;
      }
      if (Date.now() - t0 > 40) { if (onProgress) onProgress((i + 1) / n); await tick(); t0 = Date.now(); }
    }
    return { n, id, cmp };
  }
  // colour of a value 0–1 along stops
  function ramp(stops, t) {
    const x = Math.max(0, Math.min(1, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
    const a = stops[i].match(/\w\w/g).map((h) => parseInt(h, 16)), b = stops[i + 1].match(/\w\w/g).map((h) => parseInt(h, 16));
    return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('');
  }
  const IDENTITY_RAMP = ['#FFFFFF', '#DCE9F5', '#9EC5E4', '#5A9BD0', '#2A6FB0', '#173F73'];   // white to dark blue
  // names: row labels; m: { n, id }; opts: width, fontSize, fontFamily, min, max, image (data URL of the cells, drawn instead of rects),
  // numbers (write the values in the cells), title, theme
  function heatmapSVG(names, m, opts = {}) {
    const n = m.n, fs = opts.fontSize || 10, family = opts.fontFamily || 'Arial, Helvetica, sans-serif';
    const th = Object.assign({ bg: '#ffffff', ink: '#1d1d1b', muted: '#6b6b66' }, opts.theme || {});
    const showNames = opts.names !== false && n <= 400;
    const nameLen = showNames ? Math.max(...names.map((s) => String(s).length)) : 0;
    let lo = opts.min, hi = opts.max;
    const known = (i, j) => !m.cmp || m.cmp[i * n + j] > 0;     // pairs with no position in common have no identity
    if (lo == null || hi == null) { let a = 100; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && known(i, j)) a = Math.min(a, m.id[i * n + j]); lo = lo ?? Math.floor(Math.min(a, 100) / 5) * 5; hi = hi ?? 100; }
    if (hi - lo < 1) lo = Math.max(0, hi - 1);
    const legendW = fs * 9, W = Math.max(240, opts.width || 700), titleH = opts.title ? fs * 2 : 0;
    // names are drawn no taller than a cell, so the space kept for them is found together with the cell size
    let lfs = fs, labW = 0, cell = 1;
    for (let k = 0; k < 6; k++) {
      labW = showNames ? Math.min(260 * lfs / fs, nameLen * lfs * 0.56 + 6) : 0;
      cell = Math.max(0.5, Math.min((W - labW - legendW - 30) / n, fs * 2.4));
      const next = Math.min(fs, Math.max(3, cell * 0.85));
      if (Math.abs(next - lfs) < 0.05) break;
      lfs = next;
    }
    const gx = 10 + labW, gy = 10 + titleH + (showNames ? labW : 0);
    const H = gy + n * cell + 16;
    const out = [];
    const col = (v, i, j) => (i != null && i !== j && !known(i, j) ? '#E4E4E0' : ramp(IDENTITY_RAMP, (v - lo) / (hi - lo)));
    if (opts.title) out.push(`<text x="10" y="${PT(10 + fs * 1.2)}" font-size="${PT(fs * 1.2)}" font-weight="600" fill="${th.ink}">${esc(opts.title)}</text>`);
    if (opts.image) out.push(`<image x="${PT(gx)}" y="${PT(gy)}" width="${PT(n * cell)}" height="${PT(n * cell)}" preserveAspectRatio="none" style="image-rendering:pixelated" href="${opts.image}"/>`);
    else for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out.push(`<rect x="${PT(gx + j * cell)}" y="${PT(gy + i * cell)}" width="${PT(cell + 0.05)}" height="${PT(cell + 0.05)}" fill="${col(m.id[i * n + j], i, j)}"/>`);
    if (opts.numbers && cell >= fs * 1.6) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = m.id[i * n + j], t = (v - lo) / (hi - lo);
      out.push(`<text x="${PT(gx + (j + 0.5) * cell)}" y="${PT(gy + (i + 0.5) * cell)}" font-size="${PT(Math.min(fs * 0.8, cell * 0.38))}" fill="${t > 0.55 ? '#ffffff' : th.ink}" text-anchor="middle" dominant-baseline="central">${Math.round(v)}</text>`);
    }
    out.push(`<rect x="${PT(gx)}" y="${PT(gy)}" width="${PT(n * cell)}" height="${PT(n * cell)}" fill="none" stroke="${th.muted}" stroke-width="0.6"/>`);
    if (showNames) {
      names.forEach((s, i) => {
        out.push(`<text x="${PT(gx - 4)}" y="${PT(gy + (i + 0.5) * cell)}" font-size="${PT(lfs)}" fill="${th.ink}" text-anchor="end" dominant-baseline="central">${esc(s)}</text>`);
        const x = gx + (i + 0.5) * cell;
        out.push(`<text x="${PT(x)}" y="${PT(gy - 4)}" font-size="${PT(lfs)}" fill="${th.ink}" transform="rotate(-90 ${PT(x)} ${PT(gy - 4)})" dominant-baseline="central">${esc(s)}</text>`);
      });
    }
    // colour key
    const kx = gx + n * cell + 18, ky = gy, kh = Math.min(n * cell, fs * 14);
    out.push(`<text x="${PT(kx)}" y="${PT(ky - 6)}" font-size="${PT(fs)}" font-weight="600" fill="${th.ink}">Identity (%)</text>`);
    for (let i = 0; i < 40; i++) out.push(`<rect x="${PT(kx)}" y="${PT(ky + (i / 40) * kh)}" width="${PT(fs * 1.1)}" height="${PT(kh / 40 + 0.3)}" fill="${ramp(IDENTITY_RAMP, 1 - i / 39)}"/>`);
    out.push(`<rect x="${PT(kx)}" y="${PT(ky)}" width="${PT(fs * 1.1)}" height="${PT(kh)}" fill="none" stroke="${th.muted}" stroke-width="0.5"/>`);
    out.push(`<text x="${PT(kx + fs * 1.5)}" y="${PT(ky + fs * 0.4)}" font-size="${PT(fs * 0.9)}" fill="${th.ink}">${Math.round(hi)}</text><text x="${PT(kx + fs * 1.5)}" y="${PT(ky + kh)}" font-size="${PT(fs * 0.9)}" fill="${th.ink}">${Math.round(lo)}</text>`);
    const Wt = Math.max(W, kx + fs * 5);
    const bg = opts.background === false ? '' : `<rect width="100%" height="100%" fill="${th.bg}"/>`;
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(Wt)} ${Math.ceil(H)}" width="${Math.ceil(Wt)}" height="${Math.ceil(H)}" font-family="${esc(family)}">${bg}${out.join('')}</svg>`, width: Wt, height: H, lo, hi, cell, gx, gy, color: col };
  }

  // ---------- near-duplicates: greedy clustering at a minimum identity ----------
  // items: [{ id, seq (letters only), first (bool: prefer as the kept one) }]; opts: identity (0–1), dna, keep 'longest' | 'order'
  // Identity of two sequences = identical residues in their best overlap alignment / length of the shorter one (as in CD-HIT).
  function wordLength(t, dna) {
    if (dna) return t >= 0.95 ? 10 : t >= 0.9 ? 8 : t >= 0.85 ? 6 : 5;
    return t >= 0.7 ? 5 : t >= 0.6 ? 4 : 3;
  }
  function words(seq, k, dna) {                     // sorted codes of all words of length k
    const code = dna ? { A: 0, C: 1, G: 2, T: 3, U: 3 } : null, bits = dna ? 2 : 5, out = [];
    let v = 0, valid = 0;
    const mask = 2 ** (bits * k) - 1;
    for (let i = 0; i < seq.length; i++) {
      const c = dna ? code[seq[i]] : seq.charCodeAt(i) - 65;
      if (c == null || c < 0 || c > 31) { valid = 0; v = 0; continue; }
      v = ((v * (1 << bits)) + c) % (mask + 1); valid++;
      if (valid >= k) out.push(v);
    }
    return Int32Array.from(out).sort();
  }
  function sharedWords(a, b) { let i = 0, j = 0, c = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { c++; i++; j++; } else if (a[i] < b[j]) i++; else j++; } return c; }
  // overlap alignment (free gaps at the ends), counting identical pairs along the best path
  function overlapIdentity(a, b) {
    const m = a.length, n = b.length, MATCH = 2, MIS = -1, GAP = -2;
    let S0 = new Int32Array(n + 1), I0 = new Int32Array(n + 1), S1 = new Int32Array(n + 1), I1 = new Int32Array(n + 1);
    const bc = new Uint16Array(n); for (let j = 0; j < n; j++) bc[j] = b.charCodeAt(j);
    let best = -1e9, bestI = 0;
    for (let i = 1; i <= m; i++) {
      const ac = a.charCodeAt(i - 1);
      S1[0] = 0; I1[0] = 0;
      for (let j = 1; j <= n; j++) {
        const eq = ac === bc[j - 1];
        let s = S0[j - 1] + (eq ? MATCH : MIS), id = I0[j - 1] + (eq ? 1 : 0);
        const up = S0[j] + GAP, left = S1[j - 1] + GAP;
        if (up > s || (up === s && I0[j] > id)) { s = up; id = I0[j]; }
        if (left > s || (left === s && I1[j - 1] > id)) { s = left; id = I1[j - 1]; }
        S1[j] = s; I1[j] = id;
      }
      if (S1[n] > best || (S1[n] === best && I1[n] > bestI)) { best = S1[n]; bestI = I1[n]; }
      let t = S0; S0 = S1; S1 = t; t = I0; I0 = I1; I1 = t;
    }
    for (let j = 1; j <= n; j++) if (S0[j] > best || (S0[j] === best && I0[j] > bestI)) { best = S0[j]; bestI = I0[j]; }
    return bestI / Math.max(1, Math.min(m, n));
  }
  async function nearDuplicates(items, opts = {}) {
    const t = Math.max(0.5, Math.min(1, opts.identity ?? 0.95)), dna = !!opts.dna, k = wordLength(t, dna);
    const list = items.map((x, i) => ({ id: x.id, seq: String(x.seq).toUpperCase().replace(/[^A-Z]/g, ''), first: !!x.first, i }));
    list.sort((p, q) => (q.first - p.first) || (opts.keep === 'order' ? p.i - q.i : q.seq.length - p.seq.length || p.i - q.i));
    for (const x of list) x.w = words(x.seq, k, dna);
    const reps = [], clusters = new Map();
    let t0 = Date.now(), done = 0, aligned = 0;
    for (const x of list) {
      let home = null, hid = 0;
      if (!x.first) {                               // sequences to keep (marked ones, your query) always start their own group
        const L = x.seq.length;
        const cands = [];
        for (const r of reps) {
          const Ls = Math.min(L, r.seq.length);
          const need = Ls - k + 1 - (1 - t) * Ls * k;
          const sh = sharedWords(x.w, r.w);
          if (sh >= need) cands.push([sh, r]);
        }
        cands.sort((p, q) => q[0] - p[0]);
        for (const [, r] of cands.slice(0, 40)) {
          let v;
          if (t >= 0.999) v = r.seq.includes(x.seq) || x.seq.includes(r.seq) ? 1 : 0;
          else { v = overlapIdentity(x.seq, r.seq); aligned++; }
          if (v >= t - 1e-9) { home = r; hid = v; break; }
        }
      }
      if (home) clusters.get(home.id).members.push({ id: x.id, identity: hid });
      else { reps.push(x); clusters.set(x.id, { rep: x.id, members: [] }); }
      done++;
      if (Date.now() - t0 > 40) { if (opts.onProgress) opts.onProgress(done / list.length); await tick(); t0 = Date.now(); }
    }
    return { clusters: [...clusters.values()], k, aligned, identity: t };
  }

  const api = { prune, rf, untangle, crossings, matchPairs, tanglegram, identityMatrix, heatmapSVG, ramp, IDENTITY_RAMP, nearDuplicates, overlapIdentity, leaves, italicName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CompareKit = api;
})(typeof self !== 'undefined' ? self : this);
