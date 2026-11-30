/* AlnKit – alignment colouring, sequence logos, reference numbering and motif search.
   Pure functions (no page access), so they can be tested in Node. */
(function (root) {
  'use strict';
  // Residue groups (ClustalX-like) with colour-blind-safe colours (Okabe & Ito).
  const CATS = [
    { name: 'hydrophobic', res: 'AVILMC', color: '#0072B2' },
    { name: 'aromatic', res: 'FWYH', color: '#56B4E9' },
    { name: 'positive', res: 'KR', color: '#D55E00' },
    { name: 'negative', res: 'DE', color: '#CC79A7' },
    { name: 'polar', res: 'STNQ', color: '#009E73' },
    { name: 'glycine', res: 'G', color: '#E69F00' },
    { name: 'proline', res: 'P', color: '#882255' },
  ];
  const NUC = { A: '#009E73', C: '#0072B2', G: '#E69F00', T: '#D55E00', U: '#D55E00' };
  const KD = { I: 4.5, V: 4.2, L: 3.8, F: 2.8, C: 2.5, M: 1.9, A: 1.8, G: -0.4, T: -0.7, S: -0.8, W: -0.9, Y: -1.3, P: -1.6, H: -3.2, E: -3.5, Q: -3.5, D: -3.5, N: -3.5, K: -3.9, R: -4.5 };
  const catIndex = {};
  CATS.forEach((c, i) => { for (const r of c.res) catIndex[r] = i; });
  const isGap = (c) => c === '-' || c === '.';

  // Per-column summary: most common residue, its share of all sequences, and the share of each residue group.
  function columnStats(rows) {
    const n = rows.length, L = n ? rows[0].length : 0, nc = CATS.length;
    const cons = new Array(L), consFrac = new Float32Array(L), gapFrac = new Float32Array(L), catFrac = new Float32Array(L * nc);
    for (let c = 0; c < L; c++) {
      const cnt = {}; let best = 0, bestCh = '-', gaps = 0;
      for (const r of rows) {
        const ch = r[c].toUpperCase();
        if (isGap(ch)) { gaps++; continue; }
        cnt[ch] = (cnt[ch] || 0) + 1;
        if (cnt[ch] > best) { best = cnt[ch]; bestCh = ch; }
        const k = catIndex[ch]; if (k !== undefined) catFrac[c * nc + k] += 1;
      }
      for (let k = 0; k < nc; k++) catFrac[c * nc + k] /= n;
      cons[c] = bestCh; consFrac[c] = best / n; gapFrac[c] = gaps / n;
    }
    return { n, L, cons, consFrac, gapFrac, catFrac };
  }
  function columnCounts(rows, c) {
    const cnt = {}; let ng = 0;
    for (const r of rows) { const ch = r[c].toUpperCase(); if (isGap(ch)) continue; cnt[ch] = (cnt[ch] || 0) + 1; ng++; }
    return { cnt, ng };
  }
  // Letters of a sequence logo for one column: [{ch, bits}] from small to large.
  function logoColumn(rows, c, isDNA) {
    const { cnt, ng } = columnCounts(rows, c);
    if (!ng) return [];
    let H = 0;
    for (const ch in cnt) { const p = cnt[ch] / ng; H -= p * Math.log2(p); }
    const ic = Math.max(0, Math.log2(isDNA ? 4 : 20) - H) * ng / rows.length;     // gappy columns count less
    return Object.keys(cnt).map((ch) => ({ ch, bits: cnt[ch] / ng * ic })).sort((a, b) => a.bits - b.bits);
  }
  const maxBits = (isDNA) => Math.log2(isDNA ? 4 : 20);
  // Colour of a residue in the alignment for a scheme: [background, alpha, light text?] or null.
  function cellStyle(scheme, ch, c, st, isDNA) {
    const u = ch.toUpperCase();
    if (isGap(u)) return null;
    if (scheme === 'identity') {
      if (u !== st.cons[c]) return null;
      const f = st.consFrac[c];
      return f >= 0.8 ? ['accent', 0.85, true] : f >= 0.6 ? ['accent', 0.5, false] : f >= 0.4 ? ['accent', 0.22, false] : null;
    }
    if (scheme === 'chemistry') {
      if (isDNA) return NUC[u] ? [NUC[u], 0.35, false] : null;
      const k = catIndex[u]; if (k === undefined) return null;
      return st.catFrac[c * CATS.length + k] >= 0.5 ? [CATS[k].color, 0.38, false] : null;
    }
    if (scheme === 'hydro') {
      const v = KD[u]; if (v === undefined) return null;
      const t = v / 4.5;
      return t >= 0 ? ['#D55E00', 0.12 + 0.5 * t, false] : ['#0072B2', 0.12 + 0.5 * -t, false];
    }
    if (scheme === 'nucleotide') return NUC[u] ? [NUC[u], 0.42, false] : null;
    return null;
  }
  const letterColor = (ch, isDNA) => { const u = ch.toUpperCase(); if (isDNA) return NUC[u] || null; const k = catIndex[u]; return k === undefined ? null : CATS[k].color; };
  const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
  const blend = (hex, a, bgHex) => [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * a + parseInt(bgHex.slice(i, i + 2), 16) * (1 - a)));

  // Residue numbers of one aligned sequence for every column (0 where it has a gap).
  function refNumbers(row) {
    const out = new Int32Array(row.length); let k = 0;
    for (let i = 0; i < row.length; i++) if (!isGap(row[i])) out[i] = ++k;
    return out;
  }
  // Motif patterns: letters, x (any; N also for DNA), [ST] classes, x(2) or {2,3} repeats,
  // PROSITE dashes (S-x-x-K), < at the start = sequence start, > at the end = sequence end.
  function motifRegex(pattern, isDNA) {
    let p = String(pattern || '').toUpperCase().replace(/\s+/g, '').replace(/\.$/, '');
    if (!p) return null;
    if (/^[A-Z](-[A-Z\[\]{}()0-9,<>]+)+$/.test(p) || p.includes('-')) p = p.replace(/-/g, '');
    let out = '', i = 0;
    if (p[0] === '<') { out += '^'; i++; }
    while (i < p.length) {
      const ch = p[i];
      if (ch === '>' && i === p.length - 1) { out += '$'; i++; continue; }
      if (ch === '[') { const j = p.indexOf(']', i); if (j < 0) return null; const body = p.slice(i + 1, j); if (!/^[A-Z]+$/.test(body)) return null; out += '[' + body + ']'; i = j + 1; }
      else if (ch === '{' || ch === '(') { const close = ch === '{' ? '}' : ')', j = p.indexOf(close, i); if (j < 0) return null; const body = p.slice(i + 1, j); if (!/^\d+(,\d+)?$/.test(body)) return null; out += '{' + body + '}'; i = j + 1; }
      else if (ch === 'X' || (isDNA && ch === 'N')) { out += '.'; i++; }
      else if (/[A-Z*]/.test(ch)) { out += ch === '*' ? '\\*' : ch; i++; }
      else return null;
    }
    try { return new RegExp('(?=(' + out + '))', 'g'); } catch (e) { return null; }
  }
  // Find a motif in every sequence; return the alignment columns where most sequences have it.
  function findMotif(rows, pattern, isDNA) {
    const re = motifRegex(pattern, isDNA);
    if (!re) return { error: 'Use letters, x for any residue, [ST] for a choice, x(2) for repeats; for example SxxK or S-x-x-K.' };
    const starts = new Map(), perRow = [];
    rows.forEach((row, r) => {
      const map = [], plain = [];
      for (let c = 0; c < row.length; c++) if (!isGap(row[c])) { map.push(c); plain.push(row[c].toUpperCase()); }
      const s = plain.join('');
      re.lastIndex = 0; let m; const hits = [];
      while ((m = re.exec(s)) !== null) {
        const len = m[1].length;
        if (len) { const c0 = map[m.index], c1 = map[m.index + len - 1]; hits.push([c0, c1]); const key = c0 + ':' + c1; starts.set(key, (starts.get(key) || 0) + 1); }
        re.lastIndex = m.index + 1;
        if (hits.length > 500) break;
      }
      perRow.push(hits);
    });
    if (!starts.size) return { count: 0, total: rows.length, perRow };
    let best = null, bc = 0;
    for (const [k, v] of starts) if (v > bc) { bc = v; best = k; }
    const [c0, c1] = best.split(':').map(Number);
    const withAny = perRow.filter((h) => h.length).length;
    return { col0: c0, col1: c1, count: bc, any: withAny, total: rows.length, perRow };
  }

  const api = { CATS, NUC, KD, columnStats, columnCounts, logoColumn, maxBits, cellStyle, letterColor, rgba, blend, refNumbers, motifRegex, findMotif, isGap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AlnKit = api;
})(typeof self !== 'undefined' ? self : this);
