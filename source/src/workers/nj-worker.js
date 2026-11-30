/*
 * Quick tree: distance matrix + Neighbor-Joining (Saitou & Nei 1987), with an
 * optional bootstrap. Pure JavaScript, runs in a Web Worker.
 * message in : { type:'run', ids:[...], seqs:[aligned strings], seqType:'protein'|'dna',
 *                model:'poisson'|'pdist'|'k2p'|'jc', boots: 0|100|500|1000, seed }
 * messages out: {type:'progress', text}, {type:'done', newick, ms, info}, {type:'error', text}
 */
(function () {
  'use strict';
  const MAXD = 10;                                  // used when a distance cannot be estimated (saturated)

  function encode(seqs, seqType) {
    const map = new Uint8Array(256).fill(255);
    const alpha = seqType === 'dna' ? 'ACGT' : 'ARNDCQEGHILKMFPSTWYV';
    for (let i = 0; i < alpha.length; i++) { map[alpha.charCodeAt(i)] = i; map[alpha.toLowerCase().charCodeAt(i)] = i; }
    if (seqType === 'dna') { map['U'.charCodeAt(0)] = 3; map['u'.charCodeAt(0)] = 3; }
    return seqs.map((s) => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = map[s.charCodeAt(i)]; return a; });
  }

  // Pairwise deletion: only sites where both sequences have a valid residue count.
  function distances(codes, weights, seqType, model) {
    const n = codes.length, L = codes[0].length, D = new Float64Array(n * n);
    let saturated = 0, noOverlap = 0;
    for (let i = 0; i < n; i++) {
      const a = codes[i];
      for (let j = i + 1; j < n; j++) {
        const b = codes[j];
        let sites = 0, diff = 0, ts = 0;
        for (let k = 0; k < L; k++) {
          const w = weights ? weights[k] : 1;
          if (!w) continue;
          const x = a[k], y = b[k];
          if (x === 255 || y === 255) continue;
          sites += w;
          if (x !== y) { diff += w; if (seqType === 'dna' && ((x & 1) === (y & 1))) ts += w; }  // A0 G2 purines, C1 T3 pyrimidines
        }
        let d;
        if (sites === 0) { d = MAXD; noOverlap++; }
        else {
          const p = diff / sites;
          if (model === 'pdist') d = p;
          else if (model === 'poisson') d = p < 1 ? -Math.log(1 - p) : Infinity;
          else if (model === 'jc') { const t = 1 - (4 / 3) * p; d = t > 0 ? -0.75 * Math.log(t) : Infinity; }
          else { // k2p
            const P = ts / sites, Q = (diff - ts) / sites;
            const t1 = 1 - 2 * P - Q, t2 = 1 - 2 * Q;
            d = t1 > 0 && t2 > 0 ? -0.5 * Math.log(t1) - 0.25 * Math.log(t2) : Infinity;
          }
          if (!isFinite(d) || d > MAXD) { d = MAXD; saturated++; }
        }
        D[i * n + j] = D[j * n + i] = d;
      }
    }
    return { D, saturated, noOverlap };
  }

  // Neighbor-Joining. Returns an unrooted tree (root with 3 children) of plain nodes.
  function nj(Din, n, names) {
    const D = Float64Array.from(Din);
    const nodes = names.map((nm) => ({ name: nm, len: 0, support: null, children: [] }));
    let act = Array.from({ length: n }, (_, i) => i);       // active matrix rows
    const r = new Float64Array(n);
    for (const i of act) { let s = 0; for (const j of act) s += D[i * n + j]; r[i] = s; }
    while (act.length > 3) {
      const m = act.length;
      let best = Infinity, bi = -1, bj = -1;
      for (let x = 0; x < m; x++) {
        const i = act[x], ri = r[i], row = i * n;
        for (let y = x + 1; y < m; y++) {
          const j = act[y];
          const q = (m - 2) * D[row + j] - ri - r[j];
          if (q < best) { best = q; bi = i; bj = j; }
        }
      }
      const dij = D[bi * n + bj];
      let li = 0.5 * dij + (r[bi] - r[bj]) / (2 * (m - 2));
      let lj = dij - li;
      if (li < 0) { lj -= li; li = 0; }                     // no negative branch lengths
      if (lj < 0) { li -= lj; lj = 0; }
      nodes[bi].len = li; nodes[bj].len = lj;
      const u = { name: '', len: 0, support: null, children: [nodes[bi], nodes[bj]] };
      // the new node u takes row bi; row bj is retired
      for (const k of act) {
        if (k === bi || k === bj) continue;
        const dk = 0.5 * (D[bi * n + k] + D[bj * n + k] - dij);
        r[k] += dk - D[k * n + bi] - D[k * n + bj];
        D[bi * n + k] = D[k * n + bi] = dk;
      }
      act = act.filter((k) => k !== bj);
      nodes[bi] = u;
      let s = 0; for (const k of act) if (k !== bi) s += D[bi * n + k]; r[bi] = s;
    }
    const [a, b, c] = act;
    const dab = D[a * n + b], dac = D[a * n + c], dbc = D[b * n + c];
    nodes[a].len = Math.max(0, (dab + dac - dbc) / 2);
    nodes[b].len = Math.max(0, (dab + dbc - dac) / 2);
    nodes[c].len = Math.max(0, (dac + dbc - dab) / 2);
    return { name: '', len: 0, support: null, children: [nodes[a], nodes[b], nodes[c]] };
  }

  // splits as strings of 0/1 (side without leaf 0 marked 1), for bootstrap counting
  function splitKeys(tree, order) {
    const n = order.length, pos = new Map(order.map((nm, i) => [nm, i]));
    const keys = new Map();
    (function walk(node) {
      if (!node.children.length) { const b = new Uint8Array(n); b[pos.get(node.name)] = 1; return b; }
      const b = new Uint8Array(n);
      for (const c of node.children) { const cb = walk(c); for (let i = 0; i < n; i++) b[i] |= cb[i]; }
      let size = 0; for (let i = 0; i < n; i++) size += b[i];
      if (node !== tree && size > 1 && size < n - 1) {
        let key = '';
        const flip = b[0] === 1;
        for (let i = 0; i < n; i++) key += (flip ? 1 - b[i] : b[i]);
        keys.set(node, key);
      }
      return b;
    })(tree);
    return keys;
  }

  function rng(seed) {                               // small deterministic generator (mulberry32)
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function toNewick(t) {
    const w = (n, root) => (n.children.length ? '(' + n.children.map((c) => w(c, false)).join(',') + ')' + (n.support != null && !root ? n.support : '') : n.name) +
      (root ? '' : ':' + Number(n.len.toPrecision(10)));
    return w(t, true) + ';';
  }

  function run(msg, progress) {
    const t0 = Date.now();
    const n = msg.ids.length;
    if (n < 3) throw new Error('At least 3 sequences are needed for a tree.');
    const codes = encode(msg.seqs, msg.seqType);
    const L = codes[0].length;
    progress('Computing distances');
    const base = distances(codes, null, msg.seqType, msg.model);
    const tree = nj(base.D, n, msg.ids);
    const boots = msg.boots || 0;
    if (boots > 0) {
      const ref = splitKeys(tree, msg.ids), counts = new Map([...ref.values()].map((k) => [k, 0]));
      const rand = rng(msg.seed || 12345), w = new Int32Array(L);
      for (let b = 0; b < boots; b++) {
        w.fill(0); for (let k = 0; k < L; k++) w[Math.floor(rand() * L)]++;
        const bt = nj(distances(codes, w, msg.seqType, msg.model).D, n, msg.ids);
        for (const key of splitKeys(bt, msg.ids).values()) if (counts.has(key)) counts.set(key, counts.get(key) + 1);
        if (b % 5 === 4 || b === boots - 1) progress(`Bootstrap ${b + 1} / ${boots}`);
      }
      for (const [node, key] of ref) node.support = String(Math.round(100 * counts.get(key) / boots));
    }
    return { newick: toNewick(tree), ms: Date.now() - t0,
      info: { saturated: base.saturated, noOverlap: base.noOverlap, sites: L } };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { run, nj, distances, encode, toNewick }; return; }
  self.onmessage = (ev) => {
    const msg = ev.data;
    if (msg.type === 'init') { self.postMessage({ type: 'ready', ms: 0, size: 0 }); return; }
    if (msg.type !== 'run') return;
    try {
      let last = 0;
      const r = run(msg, (text) => { const now = Date.now(); if (now - last > 150) { last = now; self.postMessage({ type: 'progress', text }); } });
      self.postMessage({ type: 'done', newick: r.newick, ms: r.ms, info: r.info });
    } catch (e) {
      self.postMessage({ type: 'error', text: String(e && e.message || e) });
    }
  };
})();
