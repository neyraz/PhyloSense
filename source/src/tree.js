/*
 * TreeKit: tree data model, rooting and drawing for the tree builder.
 * A node is a plain object: { name, len, support, children: [], collapsed?, color?, labelColor? }
 *  - leaves have name = sequence id (e.g. "s12"); display names are looked up when drawing
 *  - support = text of the support value for the branch ABOVE the node (null if none)
 * Plain objects (no parent pointers) so a tree can be saved as JSON.
 */
(function (root) {
  'use strict';

  // ---------- Newick ----------
  function parseNewick(str) {
    const s = str.trim().replace(/;\s*$/, '');
    let i = 0;
    const skipComment = () => { while (s[i] === '[') { const j = s.indexOf(']', i); i = j < 0 ? s.length : j + 1; } };
    function label() {
      skipComment();
      if (s[i] === "'") {
        let out = ''; i++;
        while (i < s.length) { if (s[i] === "'" && s[i + 1] === "'") { out += "'"; i += 2; } else if (s[i] === "'") { i++; break; } else out += s[i++]; }
        return out;
      }
      let l = ''; while (i < s.length && !',:();['.includes(s[i])) l += s[i++];
      return l.trim();
    }
    function node() {
      const n = { name: '', len: 0, support: null, children: [] };
      skipComment();
      if (s[i] === '(') {
        i++;
        for (;;) {
          n.children.push(node());
          skipComment();
          if (s[i] === ',') { i++; continue; }
          break;
        }
        if (s[i] !== ')') throw new Error('Newick: missing ")" at position ' + i);
        i++;
      }
      const lab = label();
      if (n.children.length) { if (lab !== '') n.support = lab; } else n.name = lab;
      skipComment();
      if (s[i] === ':') { i++; let num = ''; while (i < s.length && !',();['.includes(s[i])) num += s[i++]; n.len = parseFloat(num) || 0; }
      skipComment();
      return n;
    }
    const t = node();
    if (i < s.length && s.slice(i).trim() !== '') throw new Error('Newick: unexpected text at position ' + i);
    if (t.support != null) t.rootLabel = t.support;
    t.len = 0; t.support = null;
    return t;
  }

  function newickLabel(x) {
    const t = String(x);
    return /^[^\s(),:;'\[\]]+$/.test(t) ? t : "'" + t.replace(/'/g, "''") + "'";
  }
  // labelOf(leaf) gives the text for a leaf; options: { supports, lengths }
  function toNewick(tree, labelOf, opt = {}) {
    const sup = opt.supports !== false, lens = opt.lengths !== false;
    function w(n, isRoot) {
      let out = '';
      if (n.children.length) out = '(' + n.children.map((c) => w(c, false)).join(',') + ')' + (sup && n.support != null && !isRoot ? newickLabel(n.support) : '');
      else out = newickLabel(labelOf ? labelOf(n) : n.name);
      if (lens && !isRoot) out += ':' + String(Number((+n.len || 0).toPrecision(10)));
      return out;
    }
    return w(tree, true) + ';';
  }

  // ---------- helpers ----------
  const clone = (t) => JSON.parse(JSON.stringify(t));
  function parentMap(tree) {
    const m = new Map();
    (function walk(n) { for (const c of n.children) { m.set(c, n); walk(c); } })(tree);
    return m;
  }
  function leaves(n, out = []) { if (!n.children.length) out.push(n); else n.children.forEach((c) => leaves(c, out)); return out; }
  function leafCount(n) { return n.children.length ? n.children.reduce((s, c) => s + leafCount(c), 0) : 1; }
  function allNodes(n, out = []) { out.push(n); n.children.forEach((c) => allNodes(c, out)); return out; }

  // Re-root on the branch above `child`, at distance `fromChild` from it.
  // Node objects are kept (so colours and collapsed flags survive); support
  // values stay with their branches.
  function reroot(tree, child, fromChild) {
    const parents = parentMap(tree);
    if (!parents.has(child)) return tree;
    const p = parents.get(child);
    const L = +child.len || 0;
    const d = fromChild == null ? L / 2 : Math.min(Math.max(fromChild, 0), L);
    const newRoot = { name: '', len: 0, support: null, children: [] };
    p.children.splice(p.children.indexOf(child), 1);
    newRoot.children.push(child);
    child.len = d;
    let cur = p, attachTo = newRoot, edgeLen = L - d, edgeSup = child.support, lastParent = newRoot;
    while (cur) {
      const up = parents.get(cur);
      const upLen = cur.len, upSup = cur.support;
      if (up) up.children.splice(up.children.indexOf(cur), 1);
      attachTo.children.push(cur);
      cur.len = edgeLen; cur.support = edgeSup;
      lastParent = attachTo;
      attachTo = cur; edgeLen = upLen; edgeSup = upSup;
      cur = up;
    }
    const oldRoot = attachTo;            // the former root, now somewhere inside the tree
    if (oldRoot !== newRoot && oldRoot.children.length === 1) {
      const only = oldRoot.children[0];
      lastParent.children.splice(lastParent.children.indexOf(oldRoot), 1, only);
      only.len = (+only.len || 0) + (+oldRoot.len || 0);
      if (only.support == null) only.support = oldRoot.support;
    }
    return newRoot;
  }

  // Midpoint rooting: root halfway along the longest path between two leaves.
  function midpointRoot(tree) {
    const parents = parentMap(tree);
    const nbrs = (n) => { const a = n.children.map((c) => [c, +c.len || 0]); const p = parents.get(n); if (p) a.push([p, +n.len || 0]); return a; };
    const ls = leaves(tree);
    if (ls.length < 3) return tree;
    function far(start) {
      const dist = new Map([[start, 0]]), prev = new Map(), stack = [start];
      while (stack.length) {
        const u = stack.pop();
        for (const [v, l] of nbrs(u)) if (!dist.has(v)) { dist.set(v, dist.get(u) + l); prev.set(v, u); stack.push(v); }
      }
      let best = start; for (const l of ls) if (dist.get(l) > dist.get(best)) best = l;
      return { best, dist, prev };
    }
    const a = far(ls[0]).best, r = far(a), b = r.best, D = r.dist.get(b);
    if (!(D > 0)) return tree;
    let x = b, s = 0;
    while (r.prev.has(x)) {
      const y = r.prev.get(x);
      const l = r.dist.get(x) - r.dist.get(y);
      if (s + l >= D / 2) {
        const fromX = D / 2 - s;
        const edgeChild = parents.get(x) === y ? x : y;
        return reroot(tree, edgeChild, edgeChild === x ? fromX : l - fromX);
      }
      s += l; x = y;
    }
    return tree;
  }

  function ladderize(tree, bigLast = true) {
    (function walk(n) {
      n.children.forEach(walk);
      n.children.sort((x, y) => (bigLast ? leafCount(x) - leafCount(y) : leafCount(y) - leafCount(x)));
    })(tree);
    return tree;
  }

  // Support values as numbers on a 0–100 scale (FastTree gives 0–1).
  function supportScale(tree) {
    let max = 0;
    for (const n of allNodes(tree)) if (n.support != null) { const v = parseFloat(String(n.support).split('/').pop()); if (!isNaN(v)) max = Math.max(max, v); }
    return max > 0 && max <= 1 ? 100 : 1;
  }
  function supportValue(n, scale) {
    if (n.support == null) return null;
    const v = parseFloat(String(n.support).split('/').pop());
    return isNaN(v) ? null : v * scale;
  }

  // ---------- layout + SVG drawing ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PT = (v) => (Math.round(v * 10) / 10).toString();
  // Colours of the drawing itself. Publication and Presentation styles are drawn on white,
  // the Dark style on a dark background (exports look exactly like the screen).
  const THEMES = {
    light: { bg: '#ffffff', ink: '#1d1d1b', muted: '#5f5e5a', faint: '#9a9993', leader: '#c4c3bc', band: 0.15, hl: '#fff1a8', tri: '#d8d7d0', heat: ['#e6eef7', '#0b4f8a'] },
    dark: { bg: '#1c1c1a', ink: '#ecebe6', muted: '#b9b8b1', faint: '#86857f', leader: '#4c4b47', band: 0.26, hl: '#5c5220', tri: '#4c4b47', heat: ['#26313d', '#8cc3f7'] },
  };
  const mix = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const x = p(a), y = p(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('');
  };

  // Species names in italics: a leading binomial ("Escherichia coli …", "E. coli …"),
  // the genus of "Genus sp.", and a binomial in square brackets ("… [Vibrio cholerae]").
  function italicParts(t) {
    let m = t.match(/^((?:[A-Z][a-z]+|[A-Z]\.)\s[a-z][a-z-]+)(?=$|[\s,;:()_])([\s\S]*)$/);
    if (m && !/\s(sp|spp|cf|aff|str)$/.test(m[1])) return [[m[1], 1], [m[2], 0]];
    m = t.match(/^([A-Z][a-z]+)(\s(?:sp|spp)\.?(?=$|\s)[\s\S]*)$/);
    if (m) return [[m[1], 1], [m[2], 0]];
    m = t.match(/^([\s\S]*\[)((?:[A-Z][a-z]+|[A-Z]\.)\s[a-z][a-z-]+)([\s\S]*)$/);
    if (m) return [[m[1], 0], [m[2], 1], [m[3], 0]];
    return [[t, 0]];
  }
  const labelSVG = (t, italic) => (italic ? italicParts(String(t)).filter((p) => p[0]).map(([s, it]) => (it ? `<tspan font-style="italic">${esc(s)}</tspan>` : esc(s))).join('') : esc(t));

  // width of a piece of text in pixels: measured with the real font in a browser, estimated elsewhere
  let measureCtx = null;
  function textWidth(s, px, family, bold) {
    try {
      if (measureCtx === null) {
        const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : typeof document !== 'undefined' ? document.createElement('canvas') : null;
        measureCtx = (cv && cv.getContext('2d')) || false;
      }
      if (measureCtx) { measureCtx.font = `${bold ? 'bold ' : ''}${px}px ${family}`; const w = measureCtx.measureText(String(s)).width; if (w > 0) return w; }
    } catch (e) { measureCtx = false; }
    return String(s).length * px * (bold ? 0.62 : 0.58);
  }
  // labels in a column (sorted by the centre y they want) are spread so none overlap, each moving as little as
  // possible; boxes stay between lo and hi. Sets it.ly, the centre where each label goes.
  function spread1D(items, h, lo, hi) {
    const cl = [];
    for (const it of items) {
      let c = { list: [it], sum: it.y - h / 2 };
      for (;;) {
        c.top = Math.max(lo, Math.min(hi - c.list.length * h, c.sum / c.list.length));
        const p = cl[cl.length - 1];
        if (!p || p.top + p.list.length * h <= c.top + 1e-6) break;
        cl.pop();
        c = { list: p.list.concat(c.list), sum: p.sum + c.sum - c.list.length * p.list.length * h };
      }
      cl.push(c);
    }
    for (const c of cl) c.list.forEach((it, i) => { it.ly = c.top + i * h + h / 2; });
  }

  /*
   * render(tree, opts) -> { svg, index, width, height, pathToRoot(node) }
   * opts: layout 'rect' | 'circular' | 'unrooted', phylogram (bool), width (px), fontSize, fontFamily, lineWidth,
   *   style 'publication' | 'presentation' | 'dark', labelOf(leaf), italic (default true), align (line up names),
   *   support 'dots' | 'numbers' | 'off' (or the older showSupport), supportMin (default 95), supportMid (default 70),
   *   tipColor(leaf) -> name colour, groupColor(leaf) -> colour used for branches in Presentation/Dark,
   *   highlight(leaf) -> bool, legend [{label,color}], legendTitle,
   *   columns [{type:'strip'|'bar'|'heat'|'aln', title, color(leaf), value(leaf), seq(leaf), cell(ch,i), ruler, width, legend}],
   *   bands (default true: coloured clades get a shaded band), title, scaleBar (default true),
   *   markOf(leaf) -> { shape: 'star'|'circle'|'square'|'triangle'|'diamond', color } (a symbol at the tip), boldOf(leaf) -> bool,
   *   interactive (default true: hit areas and data-k attributes for clicks).
   * Every clickable element carries data-k = index of its node in `index`.
   */
  function render(tree, opts) {
    const layout = opts.layout === 'half' ? 'circular' : (opts.layout || 'rect');
    const arc = opts.layout === 'half' ? 180 : 360;                 // degrees used by the circular layout
    const showNames = opts.names !== false;
    const curved = !!opts.curved && layout !== 'unrooted';
    const wedge = opts.cladeFill === 'wedge';
    const fillOp = (th0) => (opts.cladeOpacity != null ? opts.cladeOpacity : wedge ? th0.band * 2 : th0.band);
    const fs = opts.fontSize || 12, family = opts.fontFamily || 'Arial, Helvetica, sans-serif';
    const styleName = opts.style || 'publication';
    const th = THEMES[styleName === 'dark' ? 'dark' : 'light'];
    const lw = opts.lineWidth || (styleName === 'publication' ? 1.2 : 2.2);
    const scale = supportScale(tree);
    const index = [], idOf = new Map(), parent = new Map(), geo = new Map();
    const inter = opts.interactive !== false;
    const labelOf = opts.labelOf || ((n) => n.name);
    const italic = opts.italic !== false;
    const supMode = opts.support || (opts.showSupport === false ? 'off' : 'numbers');
    const sMin = opts.supportMin ?? 95, sMid = Math.min(opts.supportMid ?? 70, sMin);
    const phylo = opts.phylogram !== false;
    const bandsOn = opts.bands !== false;
    const charW = fs * 0.6;
    const tipText = (n) => (n.collapsed ? collapsedLabel(n, labelOf) : labelOf(n));
    const kAttr = (n) => (inter ? ` data-k="${idOf.get(n)}"` : '');
    // ---- measure the visible tree (collapsed clades count as one tip) ----
    let maxDepth = 0, maxLevel = 0, nTips = 0, maxLabel = 0;
    (function measure(n, depth, level) {
      n._d = depth; n._lv = level; idOf.set(n, index.push(n) - 1);
      maxDepth = Math.max(maxDepth, depth); maxLevel = Math.max(maxLevel, level);
      if (!n.children.length || n.collapsed) {
        nTips++;
        if (showNames || n.collapsed) maxLabel = Math.max(maxLabel, String(tipText(n)).length);
        if (n.collapsed) { let md = 0; for (const l of leaves(n)) md = Math.max(md, distanceDown(n, l)); n._cd = depth + md; maxDepth = Math.max(maxDepth, n._cd); }
        return;
      }
      for (const c of n.children) { parent.set(c, n); measure(c, depth + (+c.len || 0), level + 1); }
    })(tree, 0, 0);
    // cladogram positions: tips line up; each internal node sits one step before its highest child
    const hgt = new Map();
    (function hh(n) { const h = !n.children.length ? 0 : n.collapsed ? 1 : 1 + Math.max(...n.children.map(hh)); hgt.set(n, h); return h; })(tree);
    maxLevel = hgt.get(tree);
    for (const n of index) n._lv = maxLevel - hgt.get(n);
    // ---- colours ----
    const nodeColor = new Map();                 // clade colours chosen by the user (inherited downwards)
    (function colors(n, inh) { const c = n.color || inh || null; nodeColor.set(n, c); n.children.forEach((k) => colors(k, c)); })(tree, null);
    const groupCol = new Map();                  // colour shared by every leaf below a node (Presentation/Dark)
    if (opts.groupColor && styleName !== 'publication') (function g(n) {
      if (!n.children.length) { const c = opts.groupColor(n) || null; groupCol.set(n, c); return c; }
      const cs = n.children.map(g), c = cs.every((x) => x && x === cs[0]) ? cs[0] : null;
      groupCol.set(n, c); return c;
    })(tree);
    const cladeOnBranches = styleName !== 'publication' || !bandsOn;
    const branchCol = (n) => (cladeOnBranches && nodeColor.get(n)) || groupCol.get(n) || th.ink;
    const labelCol = (n) => n.labelColor || (opts.tipColor && !n.collapsed && opts.tipColor(n)) || (n.collapsed ? nodeColor.get(n) : null) || th.ink;
    const markOf = (n) => (opts.markOf && !n.collapsed ? opts.markOf(n) : null);
    const boldAttr = (n, hl) => (hl || (opts.boldOf && !n.collapsed && opts.boldOf(n)) ? ' font-weight="700"' : '');
    const markR = Math.max(2.6, fs * 0.36);
    const tipMark = (n, x, y) => { const m = markOf(n); if (m) out.push(shapeSVG(m.shape, x, y, markR, m.color || th.ink, th.bg) .replace('<path ', '<path class="mark" ')); };
    // ---- support marks ----
    if (tree.children.length === 2 && tree.children[0].support != null && tree.children[0].support === tree.children[1].support) tree.children[1]._skipSup = true;
    const dotR = Math.max(2.2, fs * 0.24);
    const out = [];
    let parentOf = null;
    function nodeNote(n, x, y, dx, dy, anchor) {               // e.g. ancestral residues at chosen positions
      if (!opts.nodeText || !n.children.length || n.collapsed) return;
      if (!parentOf) { parentOf = new Map(); (function walk(m) { for (const c of m.children) { parentOf.set(c, m); walk(c); } })(tree); }
      const t = opts.nodeText(n, parentOf.get(n) || null); if (!t || !t.text) return;
      out.push(`<text x="${PT(x + dx)}" y="${PT(y + dy)}" text-anchor="${anchor}" font-size="${PT(fs * 0.82)}" font-family="Consolas, Menlo, monospace" font-weight="700" fill="${t.color || th.ink}" stroke="${th.bg}" stroke-width="3" paint-order="stroke" class="asr" pointer-events="none">${esc(t.text)}</text>`);
    }
    function supMark(n, x, y, dx, dy, anchor, dense) {
      if (supMode === 'off' || n === tree || !n.children.length || n.collapsed || n._skipSup) return;
      const v = supportValue(n, scale); if (v == null) return;
      if (supMode === 'dots' || dense) {
        if (v >= sMin) out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="${PT(dotR)}" fill="${th.ink}" class="sup" pointer-events="none"/>`);
        else if (v >= sMid) out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="${PT(dotR - 0.3)}" fill="${th.bg}" stroke="${th.ink}" stroke-width="1.1" class="sup" pointer-events="none"/>`);
        return;
      }
      const shown = scale === 100 ? Math.round(v) : Math.round(v * 10) / 10;
      out.push(`<text x="${PT(x + dx)}" y="${PT(y + dy)}" text-anchor="${anchor}" font-size="${PT(fs * 0.8)}" fill="${v < sMid ? th.faint : th.ink}"${v >= sMin ? ' font-weight="600"' : ''} class="sup" pointer-events="none">${shown}</text>`);
    }
    // ---- data columns ----
    const allLeaves = leaves(tree);
    const cols = (opts.columns || []).filter((c) => c && (layout !== 'unrooted') && !((c.type === 'aln' || c.type === 'domains') && layout !== 'rect')).map((c) => Object.assign({}, c));
    const cellW = Math.max(4, fs * 0.66);
    for (const c of cols) {
      if (c.type === 'bar' || c.type === 'heat') {
        const vals = allLeaves.map((l) => c.value(l)).filter((v) => v != null && isFinite(v));
        c.min = c.min ?? (vals.length ? Math.min(...vals) : 0); c.max = c.max ?? (vals.length ? Math.max(...vals) : 1);
        if (c.type === 'bar') c.min = Math.min(0, c.min);
        if (c.max === c.min) c.max = c.min + 1;
      }
      c.w = c.type === 'strip' ? Math.round(fs * 1.1) : c.type === 'heat' ? Math.round(fs * 1.4) : c.type === 'bar' ? Math.round(fs * 6) : c.type === 'aln' ? Math.ceil((c.width || 40) * cellW) : c.type === 'domains' ? Math.round(c.width || fs * 20) : 0;
    }
    // the slanted title of the column before the alignment window needs room
    cols.forEach((c, i) => { c.gap = (c.type === 'aln' || c.type === 'domains') && i > 0 && cols[i - 1].title ? Math.min(fs * 6, String(cols[i - 1].title).length * fs * 0.8 * 0.6 * 0.64) : 0; });
    const colsW = cols.reduce((a, c) => a + c.gap + c.w + 6, 0);
    const heatCol = (t) => mix(th.heat[0], th.heat[1], t);
    const collapsedColor = (n, c) => { const cs = leaves(n).map((l) => c.color(l)); return cs.every((x) => x && x === cs[0]) ? cs[0] : null; };
    // ---- clade names shown as brackets ----
    const named = allNodesVisible(tree).filter((n) => n.cladeLabel && n.children.length && !n.collapsed && n !== tree);
    // a named clade inside another named clade: the inner mark sits next to the tree, the outer one a step further out
    const namedSet = new Set(named), tierOf = new Map(), TIER = 7;
    (function tierWalk(n) {
      let t = -1;
      if (!n.collapsed) for (const c of n.children) t = Math.max(t, tierWalk(c));
      if (namedSet.has(n)) { tierOf.set(n, t + 1); return t + 1; }
      return t;
    })(tree);
    const maxTier = named.length ? Math.max(...named.map((n) => tierOf.get(n))) : 0;
    const outerTier = new Map();                 // a name goes just outside the outermost mark that covers its clade
    (function outerWalk(n, t) { if (namedSet.has(n)) { t = Math.max(t, tierOf.get(n)); outerTier.set(n, t); } if (!n.collapsed) n.children.forEach((c) => outerWalk(c, t)); })(tree, -1);
    const bracketW = named.length ? Math.max(...named.map((n) => textWidth(n.cladeLabel, fs, family, false))) + 20 + maxTier * TIER : 0;
    // ---- legend ----
    const blocks = [];
    if (opts.legend && opts.legend.length) blocks.push({ title: opts.legendTitle || '', items: opts.legend });
    for (const c of cols) {
      if (c.type === 'strip' && c.legend && c.legend.length && c.title !== opts.legendTitle) blocks.push({ title: c.title, items: c.legend });
      if (c.type === 'heat') blocks.push({ title: c.title, gradient: [c.min, c.max] });
      if (c.type === 'domains' && c.legend && c.legend.length) blocks.push({ title: c.title, items: c.legend });
    }
    if (supMode === 'dots' && allNodesVisible(tree).some((n) => n.support != null && n.children.length)) blocks.push({ title: 'Support', dots: true });
    for (const b of opts.extraLegend || []) blocks.push(b);
    if (opts.showLegend === false) blocks.length = 0;
    const fmtNum = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
    // long legend entries (such as Pfam domain names) are wrapped onto several lines, so the legend stays narrow
    for (const b of blocks) { b.titleLines = b.title ? wrapWords(b.title, LEGEND_CHARS) : []; for (const it of b.items || []) it.lines = wrapWords(it.label, LEGEND_CHARS); }
    const blockText = (b) => [...b.titleLines, ...(b.items || []).flatMap((i) => i.lines.map((l) => l + '   ')), b.dots ? `≥ ${sMid} and < ${sMin}   ` : '', b.gradient ? `${fmtNum(b.gradient[0])} – ${fmtNum(b.gradient[1])}   ` : ''];
    const blockW = (b) => 26 + Math.max(...blockText(b).map((t) => String(t).length)) * charW;
    const blockH = (b) => (b.title ? fs * 0.4 + (b.titleLines.length - 1) * fs * 1.2 : 0) + (b.items ? b.items.reduce((a, it) => a + fs * 1.45 + (it.lines.length - 1) * fs * 1.15, 0) : 0) + (b.dots ? fs * 2.9 : 0) + (b.gradient ? fs * 2.2 : 0) + fs * 2;
    // legendBelow: the legend goes under the drawing (blocks side by side), so the tree keeps the whole width
    const below = !!opts.legendBelow;
    let legendW = blocks.length && !below ? 26 + Math.max(...blocks.flatMap(blockText).map((t) => String(t).length)) * charW : 0;
    let legendH = below ? 0 : blocks.reduce((h, b) => h + (b.title ? fs * 0.4 + (b.titleLines.length - 1) * fs * 1.2 : 0) + (b.items ? b.items.reduce((a, it) => a + fs * 1.45 + (it.lines.length - 1) * fs * 1.15, 0) : 0) + (b.dots ? fs * 2.9 : 0) + (b.gradient ? fs * 2.2 : 0) + fs * 2, 0);
    const titleH = opts.title ? fs * 2.1 : 0;
    let W, H, cx = 0, cy = 0, R0 = 0, dense = false;
    const P = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const scaleOn = opts.scaleBar !== false && phylo && maxDepth > 0;

    if (layout === 'circular') {
      const ringW = cols.reduce((a, c) => a + (c.type === 'bar' ? fs * 3.5 : c.type === 'aln' ? 0 : fs * 1.1) + 3, 0);
      const spanMax = arc * Math.PI / 180;
      const perTip = (f) => nTips * (showNames ? f : f * 0.5) * 1.12 / spanMax;   // radius needed for font size f
      let fsC = fs;
      const nameW = (f) => (showNames ? maxLabel * f * 0.6 : 0);
      const span = arc < 360 ? spanMax : Math.PI * 2 * (nTips > 1 ? (nTips - 1) / nTips : 1), step = nTips > 1 ? span / (nTips - 1) : Math.PI;
      const a00 = arc < 360 ? -Math.PI / 2 - span / 2 : -Math.PI / 2;
      let k = 0;
      (function place(n) {
        if (!n.children.length || n.collapsed) { n._a = a00 + (nTips > 1 ? (k++ / (nTips - 1)) * span : span / 2); n._a0 = n._a1 = n._a; return; }
        n.children.forEach(place);
        n._a = (n.children[0]._a + n.children[n.children.length - 1]._a) / 2;
        n._a0 = n.children[0]._a0; n._a1 = n.children[n.children.length - 1]._a1;
      })(tree);
      const rootName = arc < 360 && opts.rootName ? String(opts.rootName) : '';
      // Clade names are written horizontally just outside their arcs (rb = radius of the innermost arc).
      // Names that would overlap slide apart along the ring (a thin line then joins each to its arc);
      // if the ring is too crowded for that, a name moves further out.
      // Returns [{ n, a: angle of its arc, b: box relative to the centre, anchor, tx }] (tx = x of the text anchor).
      const cfs = fs * 1.1, ch = cfs * 1.3;
      const placed = new Map();                // placements by ring radius (the size search asks for the same radius more than once)
      const placeNames = (rb) => {
        const key = Math.round(rb * 4);
        if (placed.has(key)) return placed.get(key);
        const L = named.map((n) => ({ n, a: (n._a0 + n._a1) / 2, w: textWidth(n.cladeLabel, cfs, family, true), r: rb + outerTier.get(n) * TIER + 10, k: (n._a1 - n._a0) }));
        L.sort((p, q) => p.a - q.a);
        for (const l of L) l.t = l.a;
        const N = L.length, lo = arc < 360 ? a00 : -Infinity, hi = arc < 360 ? a00 + span : Infinity;
        const boxOf = (l) => {
          const c = Math.cos(l.t), s = Math.sin(l.t), px = l.r * c, py = l.r * s;
          const fx = Math.max(0, Math.min(1, 0.5 - 2 * c)), fy = 0.5 - s / 2;   // which part of the box touches the ring
          let x0 = px - fx * l.w, y0 = py - fy * ch;
          // push the box out until no corner reaches back inside the ring
          const dx = (x0 - px) * c + Math.min(0, l.w * c), dy = (y0 - py) * s + Math.min(0, ch * s), inside = dx + dy;
          if (inside < 0) { x0 -= inside * c; y0 -= inside * s; }
          l.fx = fx; l.x0 = x0; l.y0 = y0; l.x1 = x0 + l.w; l.y1 = y0 + ch;
        };
        // overlap of two names (positive in both directions = they overlap), with a little room between them
        let ox = 0, oy = 0;
        const hit = (p, q) => { ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) + 4; oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) + 1; return ox > 0 && oy > 0; };
        const turn = (d) => (arc === 360 ? Math.atan2(Math.sin(d), Math.cos(d)) : d);
        // a name can only collide with its neighbours along the ring; with many names only nearby ones are checked
        const win = N > 24 ? 8 : N - 1;
        let best = Infinity, stale = 0;
        for (let it = 0; it < 400; it++) {
          for (const l of L) boxOf(l);
          let moved = 0;
          for (let i = 0; i < N; i++) for (let d = 1; d <= win; d++) {
            let j = i + d;
            if (j >= N) { if (arc < 360 || win === N - 1) break; j -= N; }
            const p = L[i], q = L[j];
            if (!hit(p, q)) continue;
            // how far apart along the ring: whichever is less, clearing sideways or clearing up/down
            const tm = (p.t + q.t) / 2, need = Math.min(ox / Math.max(0.05, Math.abs(Math.sin(tm))), oy / Math.max(0.05, Math.abs(Math.cos(tm)))) / p.r;
            const step = Math.min(0.03, need / 2 + 0.001) * (turn(q.t - p.t) >= 0 ? 1 : -1);
            p.t -= step; q.t += step; moved++;
          }
          for (let k = 0; k < N; k++) {
            L[k].t = Math.max(lo, Math.min(hi, L[k].t));
            if (arc < 360 && k && L[k].t < L[k - 1].t) L[k].t = L[k - 1].t;     // names keep the order of their clades
          }
          if (!moved) break;
          if (moved < best) { best = moved; stale = 0; } else if (++stale > 60) break;   // the ring is too full: stop sliding
        }
        for (const l of L) boxOf(l);
        // still crowded: names of bigger clades keep their place; a smaller clade's name moves out a line at a time until it is free
        const done = [];
        for (const l of [...L].sort((p, q) => q.k - p.k)) {
          for (let g = 0; g < N && done.some((q) => hit(l, q)); g++) { l.r += ch; boxOf(l); }
          done.push(l);
        }
        for (const l of L) {
          l.b = { x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1 };
          l.anchor = l.fx > 0.75 ? 'end' : l.fx < 0.25 ? 'start' : 'middle';
          l.tx = l.anchor === 'end' ? l.x1 : l.anchor === 'start' ? l.x0 : (l.x0 + l.x1) / 2;
        }
        placed.set(key, L);
        return L;
      };
      // how far the drawing reaches from the centre (left, right, top, bottom) for a radius R:
      // names, rings, clade arcs and the clade names written horizontally around them
      const reach = (R, f) => {
        const base = R + 6 + nameW(f) + 8 + ringW + (named.length ? 6 : 0);
        let L = base + maxTier * TIER + 4, Rt = L, T = L, B = arc < 360 ? 22 + (rootName ? fs * 1.7 : 0) + (scaleOn ? 16 : 0) : L;
        for (const l of placeNames(base)) { L = Math.max(L, -l.b.x0 + 4); Rt = Math.max(Rt, l.b.x1 + 4); T = Math.max(T, -l.b.y0 + 4); B = Math.max(B, l.b.y1 + 4); }
        return { L, R: Rt, T, B };
      };
      const target = opts.width || 900, legendRoom = legendW ? legendW + 10 : 0;
      const widthFor = (R, f) => { const e = reach(R, f); return e.L + e.R + 20 + legendRoom; };
      let R = (target - 20 - legendRoom) / 2 - (nameW(fsC) + 30 + ringW);
      if (perTip(fsC) > R) fsC = Math.max(5, Math.min(fs, spanMax * Math.max(R, 60) / (nTips * (showNames ? 1.12 : 0.56))));
      for (let it = 0; it < 8; it++) { const over = widthFor(R, fsC) - target; if (Math.abs(over) < 0.5) break; R -= over / 2; }
      R0 = Math.max(opts.minWidth != null ? 30 : 120, R, perTip(fsC));
      dense = fsC < 9 || nTips > 120;
      const ext = reach(R0, fsC);
      cx = 10 + ext.L; cy = titleH + 8 + ext.T;
      W = cx + ext.R + 10 + legendRoom;
      H = Math.max(cy + ext.B + (arc < 360 ? 0 : 6), titleH + legendH + 30);
      const rOf = (n) => (phylo ? (maxDepth ? n._d / maxDepth : 0) : (maxLevel ? n._lv / maxLevel : 0)) * R0;
      const rTip = (n) => (n.collapsed ? (phylo ? (maxDepth ? n._cd / maxDepth : 0) : 1) * R0 : rOf(n));
      const rPush = Math.min(R0, (fsC * 1.08) / Math.max(step, 1e-9));      // radius where neighbouring names stop overlapping
      const labR = (n) => (opts.align ? R0 + 6 : Math.max(rTip(n), rPush) + 6);
      const labEnd = R0 + 6 + (showNames ? maxLabel * fsC * 0.6 : 0);
      const sector = (r0, r1, a0, a1) => {
        const large = a1 - a0 > Math.PI ? 1 : 0, [x0, y0] = P(r1, a0), [x1, y1] = P(r1, a1), [x2, y2] = P(r0, a1), [x3, y3] = P(r0, a0);
        return `M${PT(x0)} ${PT(y0)}A${PT(r1)} ${PT(r1)} 0 ${large} 1 ${PT(x1)} ${PT(y1)}L${PT(x2)} ${PT(y2)}A${PT(r0)} ${PT(r0)} 0 ${large} 0 ${PT(x3)} ${PT(y3)}Z`;
      };
      if (opts.title) out.push(`<text x="12" y="${PT(fs * 1.5)}" font-size="${PT(fs * 1.35)}" font-weight="600" fill="${th.ink}">${esc(opts.title)}</text>`);
      if (bandsOn) for (const n of allNodesVisible(tree)) {
        if (!n.color || n === tree || !n.children.length || n.collapsed) continue;
        out.push(`<path d="${sector(wedge ? 0 : Math.max(0, rOf(n) - 4), labEnd + 4, n._a0 - step / 2, n._a1 + step / 2)}" fill="${n.color}" fill-opacity="${fillOp(th)}" class="band"/>`);
      }
      (function draw(n) {
        const r = rOf(n), [x, y] = P(r, n._a);
        geo.set(n, { r, a: n._a });
        if (n.children.length && !n.collapsed) {
          const a0 = n.children[0]._a, a1 = n.children[n.children.length - 1]._a;
          const [x0, y0] = P(r, a0), [x1, y1] = P(r, a1);
          const large = a1 - a0 > Math.PI ? 1 : 0, dd = PT(R0 ? r / R0 : 0);
          if (a1 > a0 && !curved) out.push(`<path d="M${PT(x0)} ${PT(y0)}A${PT(r)} ${PT(r)} 0 ${large} 1 ${PT(x1)} ${PT(y1)}" stroke="${branchCol(n)}" stroke-width="${lw}" fill="none" class="vc" data-d="${dd}"/>`);
          for (const c of n.children) {
            const rc = rOf(c), [xb, yb] = P(rc, c._a);
            let d;
            if (curved) { const m = (r + rc) / 2, [c1x, c1y] = P(m, n._a), [c2x, c2y] = P(m, c._a); d = `M${PT(x)} ${PT(y)}C${PT(c1x)} ${PT(c1y)} ${PT(c2x)} ${PT(c2y)} ${PT(xb)} ${PT(yb)}`; }
            else { const [xa, ya] = P(r, c._a); d = `M${PT(xa)} ${PT(ya)}L${PT(xb)} ${PT(yb)}`; }
            out.push(`<path d="${d}" stroke="${branchCol(c)}" stroke-width="${lw}" fill="none" stroke-linecap="round" class="br"${kAttr(c)} data-d="${dd}"/>`);
            draw(c);
          }
          supMark(n, x, y, 0, -3, 'middle', dense);
          nodeNote(n, x, y, 0, fs * 1.05, 'middle');
          if (inter) out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="5" fill="transparent" class="hit"${kAttr(n)}/>`);
        } else {
          const deg = n._a * 180 / Math.PI, flip = Math.cos(n._a) < 0;
          const rr = rTip(n);
          if (n.collapsed) {
            const da = Math.min(0.25, Math.PI / Math.max(nTips, 8));
            const [xa, ya] = P(rr, n._a - da), [xb, yb] = P(rr, n._a + da);
            out.push(`<path d="M${PT(x)} ${PT(y)}L${PT(xa)} ${PT(ya)}L${PT(xb)} ${PT(yb)}Z" fill="${nodeColor.get(n) || groupCol.get(n) || th.tri}" fill-opacity="0.55" stroke="${branchCol(n)}" stroke-width="${lw}" class="hit2"${kAttr(n)}/>`);
          }
          if (showNames && labR(n) - 3 > rr + 4) {
            const [la, lb] = P(rr + 3, n._a), [lc, ld] = P(labR(n) - 3, n._a);
            out.push(`<path d="M${PT(la)} ${PT(lb)}L${PT(lc)} ${PT(ld)}" stroke="${th.leader}" stroke-width="0.8" stroke-dasharray="1 2.5" class="lead"/>`);
          }
          const hl = opts.highlight && !n.collapsed && opts.highlight(n);
          if (showNames || n.collapsed) {
            const [lx, ly] = P(labR(n), n._a);
            out.push(`<text x="${PT(lx)}" y="${PT(ly)}" font-size="${PT(fsC)}" fill="${labelCol(n)}" dominant-baseline="central" text-anchor="${flip ? 'end' : 'start'}" transform="rotate(${PT(flip ? deg + 180 : deg)} ${PT(lx)} ${PT(ly)})" class="tip${hl ? ' hl' : ''}"${kAttr(n)}${boldAttr(n, hl)}>${labelSVG(tipText(n), italic && !n.collapsed)}</text>`);
            const [mx, my] = P(rr, n._a); tipMark(n, mx, my);
          } else {
            const [tx, ty] = P(rr, n._a);
            if (markOf(n)) tipMark(n, tx, ty);
            else out.push(`<circle cx="${PT(tx)}" cy="${PT(ty)}" r="${hl ? 4 : 1.6}" fill="${hl ? '#E69F00' : labelCol(n)}" class="tipdot"/>`);
            out.push(`<circle cx="${PT(tx)}" cy="${PT(ty)}" r="5" fill="transparent" class="hit tiphit"${kAttr(n)}/>`);
          }
        }
      })(tree);
      // rings of data outside the names
      let rr = labEnd + 8;
      for (const c of cols) {
        if (c.type === 'aln') continue;
        const w = c.type === 'bar' ? fs * 3.5 : fs * 1.1;
        for (const n of visibleTips(tree)) {
          const l = n.collapsed ? null : n;
          if (c.type === 'strip') { const col = l ? c.color(l) : collapsedColor(n, c); if (col) out.push(`<path d="${sector(rr, rr + w, n._a - step / 2 + 0.002, n._a + step / 2 - 0.002)}" fill="${col}" class="cell"/>`); }
          else if (l) {
            const v = c.value(l); if (v == null || !isFinite(v)) continue;
            const t = (v - c.min) / (c.max - c.min);
            if (c.type === 'heat') out.push(`<path d="${sector(rr, rr + w, n._a - step / 2 + 0.002, n._a + step / 2 - 0.002)}" fill="${heatCol(t)}" class="cell"/>`);
            else { const [xa, ya] = P(rr, n._a), [xb, yb] = P(rr + Math.max(0.5, t * w), n._a); out.push(`<path d="M${PT(xa)} ${PT(ya)}L${PT(xb)} ${PT(yb)}" stroke="${c.color ? c.color(l) || th.muted : th.muted}" stroke-opacity="0.75" stroke-width="${PT(Math.max(1, Math.min(fsC * 0.8, step * rr * 0.7)))}" class="cell"/>`); }
          }
        }
        rr += w + 3;
      }
      // clade names: a coloured arc outside everything, with the name written horizontally
      const rArc = (n) => rr + 6 + tierOf.get(n) * TIER;
      for (const n of named) {
        const rb = rArc(n), a0 = n._a0 - step * 0.4, a1 = n._a1 + step * 0.4;
        const [x0, y0] = P(rb, a0), [x1, y1] = P(rb, a1);
        out.push(`<path d="M${PT(x0)} ${PT(y0)}A${PT(rb)} ${PT(rb)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${PT(x1)} ${PT(y1)}" stroke="${nodeColor.get(n) || th.ink}" stroke-width="${wedge ? 5 : 3}" stroke-linecap="round" fill="none" class="brk"/>`);
      }
      for (const l of placeNames(rr + 6)) {
        const { b } = l, [ax, ay] = P(rArc(l.n) + 3.5, l.a), [ex, ey] = P(rr + 6 + outerTier.get(l.n) * TIER + 9, l.a);
        // a name that had to move away from its arc gets a thin line back to it: straight out of the arc, then to the name
        const qx = Math.max(cx + b.x0, Math.min(cx + b.x1, ex)), qy = Math.max(cy + b.y0 + 2, Math.min(cy + b.y1 - 2, ey));
        const gap = Math.hypot(qx - ex, qy - ey);
        if (Math.abs(l.t - l.a) * l.r > 3 || gap > 8) {
          const k = gap > 3 ? 1 - 2.5 / gap : 0;
          out.push(`<path d="M${PT(ax)} ${PT(ay)}L${PT(ex)} ${PT(ey)}${k ? `L${PT(ex + (qx - ex) * k)} ${PT(ey + (qy - ey) * k)}` : ''}" stroke="${th.muted}" stroke-width="0.8" fill="none" stroke-linejoin="round" class="brkline"/>`);
        }
        out.push(`<text x="${PT(cx + l.tx)}" y="${PT(cy + (b.y0 + b.y1) / 2)}" font-size="${PT(cfs)}" font-weight="600" fill="${th.ink}" dominant-baseline="central" text-anchor="${l.anchor}" class="brkl">${esc(l.n.cladeLabel)}</text>`);
      }
      if (arc < 360) {
        out.push(`<circle cx="${PT(cx)}" cy="${PT(cy)}" r="${PT(Math.max(3, lw * 2.2))}" fill="${th.ink}" class="rootdot"/>`);
        if (rootName) out.push(`<text x="${PT(cx)}" y="${PT(cy + fs * 1.7)}" font-size="${PT(fs * 1.2)}" font-weight="600" fill="${th.ink}" text-anchor="middle" class="brkl">${esc(rootName)}</text>`);
      }
      if (scaleOn) scaleBar(out, 20, H - 16, R0 / maxDepth, fs, th);
      if (dense && supMode === 'numbers' && opts.showLegend !== false) blocks.push({ title: 'Support', dots: true });
      if (blocks.length && !below) drawLegendBlocks(out, cx + ext.R + 10, 14 + titleH + fs, blocks, fs, th, sMin, sMid, fmtNum);
    } else if (layout === 'unrooted') {
      // equal-angle layout: every clade gets a slice of the circle proportional to its size
      const vis = (n) => (!n.children.length || n.collapsed ? 1 : n.children.reduce((a, c) => a + vis(c), 0));
      const edge = (c) => (phylo ? (+c.len || 0) : 1);
      (function place(n, x, y, a0, a1) {
        n._x = x; n._y2 = y; n._a = (a0 + a1) / 2;
        if (!n.children.length || n.collapsed) return;
        let a = a0; const tot = vis(n);
        for (const c of n.children) {
          const w = (a1 - a0) * vis(c) / tot, mid = a + w / 2, L = edge(c);
          place(c, x + L * Math.cos(mid), y + L * Math.sin(mid), a, a + w);
          c._a = mid; a += w;
        }
      })(tree, 0, 0, 0, 2 * Math.PI);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const n of allNodesVisible(tree)) { minX = Math.min(minX, n._x); maxX = Math.max(maxX, n._x); minY = Math.min(minY, n._y2); maxY = Math.max(maxY, n._y2); }
      const fsU = nTips > 120 ? Math.max(5, fs * 0.6) : fs;
      dense = nTips > 120;
      W = Math.max(opts.minWidth ?? 500, opts.width || 900);
      const availW = W - 24 - (legendW ? legendW + 10 : 0);
      const tipsU = visibleTips(tree);
      const txtW = (n) => String(tipText(n)).length * fsU * 0.6;
      const spanX = Math.max(maxX - minX, 1e-9), spanY = Math.max(maxY - minY, 1e-9);
      // where each name goes for a given scale; names that pile up are fanned out with dotted leaders
      function placeLabels(sc) {
        const L = new Map();
        for (const n of tipsU) {
          let tx = (n._x - minX) * sc, ty = (n._y2 - minY) * sc;
          if (n.collapsed) { const d = (phylo ? (n._cd - n._d) : 1) * sc; tx += d * Math.cos(n._a); ty += d * Math.sin(n._a); }
          L.set(n, { tx, ty, a: n._a, sx: tx + 5 * Math.cos(n._a), sy: ty + 5 * Math.sin(n._a), w: (showNames || n.collapsed) ? txtW(n) : 0, lead: false });
        }
        if (showNames && tipsU.length > 1 && tipsU.length <= 1500) fanOut(L);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        const add = (x, y, pad) => { x0 = Math.min(x0, x - pad); x1 = Math.max(x1, x + pad); y0 = Math.min(y0, y - pad); y1 = Math.max(y1, y + pad); };
        for (const n of allNodesVisible(tree)) add((n._x - minX) * sc, (n._y2 - minY) * sc, 4);
        for (const q of L.values()) { add(q.sx, q.sy, fsU * 0.6); add(q.sx + q.w * Math.cos(q.a), q.sy + q.w * Math.sin(q.a), fsU * 0.6); }
        return { L, x0, x1, y0, y1 };
      }
      function fanOut(L) {
        const items = tipsU.filter((n) => !n.collapsed).map((n) => Object.assign({ n }, L.get(n)));
        const k = items.length, par = items.map((_, i) => i);
        const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
        const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
        const segDist = (p, q) => {               // smallest distance between two name boxes (as line segments)
          const P1 = [p.sx, p.sy], P2 = [p.sx + p.w * Math.cos(p.a), p.sy + p.w * Math.sin(p.a)], Q1 = [q.sx, q.sy], Q2 = [q.sx + q.w * Math.cos(q.a), q.sy + q.w * Math.sin(q.a)];
          const ptSeg = (x, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy; let t = l2 ? ((x[0] - A[0]) * dx + (x[1] - A[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x[0] - A[0] - t * dx, x[1] - A[1] - t * dy); };
          const cr = (A, B, C) => (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
          if (cr(P1, P2, Q1) * cr(P1, P2, Q2) < 0 && cr(Q1, Q2, P1) * cr(Q1, Q2, P2) < 0) return 0;
          return Math.min(ptSeg(P1, Q1, Q2), ptSeg(P2, Q1, Q2), ptSeg(Q1, P1, P2), ptSeg(Q2, P1, P2));
        };
        for (let round = 0; round < 3; round++) {
          let merged = false;
          for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
            const p = items[i], q = items[j];
            if (find(i) === find(j) || angDiff(p.a, q.a) > 0.9) continue;
            if (Math.abs(p.sx - q.sx) > p.w + q.w + fsU * 2 || Math.abs(p.sy - q.sy) > p.w + q.w + fsU * 2) continue;
            if (segDist(p, q) < fsU * 0.92) { par[find(i)] = find(j); merged = true; }
          }
          if (!merged) break;
          const groups = new Map();
          items.forEach((it, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(it); });
          for (const g of groups.values()) {
            if (g.length < 2) continue;
            const m = Math.atan2(g.reduce((a, it) => a + Math.sin(it.n._a), 0), g.reduce((a, it) => a + Math.cos(it.n._a), 0));
            const cxg = g.reduce((a, it) => a + it.tx, 0) / g.length, cyg = g.reduce((a, it) => a + it.ty, 0) / g.length;
            const vx = -Math.sin(m), vy = Math.cos(m);
            g.sort((p, q) => ((p.tx - cxg) * vx + (p.ty - cyg) * vy + 40 * Math.sin(p.n._a - m)) - ((q.tx - cxg) * vx + (q.ty - cyg) * vy + 40 * Math.sin(q.n._a - m)));
            const delta = Math.min(0.24, 2.6 / g.length);
            const reach = Math.max(...g.map((it) => Math.hypot(it.tx - cxg, it.ty - cyg)));
            const d = Math.max(fsU * 1.12 / (2 * Math.sin(delta / 2)), reach + 10);
            g.forEach((it, i) => {
              const a = m + (i - (g.length - 1) / 2) * delta;
              Object.assign(it, { a, sx: cxg + d * Math.cos(a), sy: cyg + d * Math.sin(a), lead: true });
              Object.assign(L.get(it.n), { a, sx: it.sx, sy: it.sy, lead: true });
            });
          }
        }
      }
      // choose the scale so that the tree and all names fit the width (names do not scale with the tree)
      let sc = Math.min(availW / spanX, availW * 1.15 / spanY), lay = placeLabels(sc);
      for (let it = 0; it < 5; it++) {
        const extraX = (lay.x1 - lay.x0) - spanX * sc, extraY = (lay.y1 - lay.y0) - spanY * sc;
        const want = Math.max(1e-6, Math.min((availW - extraX) / spanX, (availW * 1.15 - extraY) / spanY));
        if (Math.abs(want - sc) / sc < 0.01) break;
        sc = Math.max(want, availW * 0.15 / Math.max(spanX, spanY)); lay = placeLabels(sc);
      }
      const ox = 12 + Math.max(0, (availW - (lay.x1 - lay.x0)) / 2) - lay.x0, oy = titleH + 12 - lay.y0;
      H = Math.max((lay.y1 - lay.y0) + 30 + titleH + 14, titleH + legendH + 30);
      W = Math.max(W, (lay.x1 - lay.x0) + 24 + (legendW ? legendW + 10 : 0));
      const X = (n) => ox + (n._x - minX) * sc, Y = (n) => oy + (n._y2 - minY) * sc;
      if (opts.title) out.push(`<text x="12" y="${PT(fs * 1.5)}" font-size="${PT(fs * 1.35)}" font-weight="600" fill="${th.ink}">${esc(opts.title)}</text>`);
      const span = Math.max(maxX - minX, maxY - minY) || 1;
      (function draw(n) {
        const x = X(n), y = Y(n);
        geo.set(n, { x, y });
        if (n.children.length && !n.collapsed) {
          for (const c of n.children) {
            out.push(`<path d="M${PT(x)} ${PT(y)}L${PT(X(c))} ${PT(Y(c))}" stroke="${branchCol(c)}" stroke-width="${lw}" fill="none" stroke-linecap="round" class="br"${kAttr(c)} data-d="${PT(Math.hypot(n._x, n._y2) / span)}"/>`);
            draw(c);
          }
          supMark(n, x, y, 3, -3, 'start', dense);
          nodeNote(n, x, y, 3, fs * 1.05, 'start');
          if (inter) out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="5" fill="transparent" class="hit"${kAttr(n)}/>`);
        } else {
          if (n.collapsed) {
            const d = (phylo ? (n._cd - n._d) : 1) * sc, da = 0.18;
            const p1 = [x + d * Math.cos(n._a - da), y + d * Math.sin(n._a - da)], p2 = [x + d * Math.cos(n._a + da), y + d * Math.sin(n._a + da)];
            out.push(`<path d="M${PT(x)} ${PT(y)}L${PT(p1[0])} ${PT(p1[1])}L${PT(p2[0])} ${PT(p2[1])}Z" fill="${nodeColor.get(n) || groupCol.get(n) || th.tri}" fill-opacity="0.55" stroke="${branchCol(n)}" stroke-width="${lw}" class="hit2"${kAttr(n)}/>`);
          }
          const q = lay.L.get(n), lx = ox + q.sx, ly = oy + q.sy, deg = q.a * 180 / Math.PI, flip = Math.cos(q.a) < 0;
          const hl = opts.highlight && !n.collapsed && opts.highlight(n);
          if (showNames || n.collapsed) {
            if (q.lead) out.push(`<path d="M${PT(ox + q.tx)} ${PT(oy + q.ty)}L${PT(lx - 2 * Math.cos(q.a))} ${PT(ly - 2 * Math.sin(q.a))}" stroke="${th.leader}" stroke-width="0.8" stroke-dasharray="1 2.5" class="lead"/>`);
            out.push(`<text x="${PT(lx)}" y="${PT(ly)}" font-size="${PT(fsU)}" fill="${labelCol(n)}" dominant-baseline="central" text-anchor="${flip ? 'end' : 'start'}" transform="rotate(${PT(flip ? deg + 180 : deg)} ${PT(lx)} ${PT(ly)})" class="tip${hl ? ' hl' : ''}"${kAttr(n)}${boldAttr(n, hl)}>${labelSVG(tipText(n), italic && !n.collapsed)}</text>`);
            tipMark(n, x, y);
          } else {
            if (markOf(n)) tipMark(n, x, y); else out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="${hl ? 4 : 2}" fill="${hl ? '#E69F00' : labelCol(n)}" class="tipdot"/>`);
            out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="5" fill="transparent" class="hit tiphit"${kAttr(n)}/>`);
          }
        }
      })(tree);
      if (phylo && opts.scaleBar !== false) scaleBar(out, 20, H - 14, sc, fs, th);
      if (blocks.length && !below) drawLegendBlocks(out, W - legendW - 6, 14 + titleH + fs, blocks, fs, th, sMin, sMid, fmtNum);
    } else {
      // ---- rectangular ----
      const rowH = Math.max(fs * 1.45, 10);
      const hdr = cols.length ? Math.min(110, Math.max(...cols.map((c) => (c.type === 'aln' || c.type === 'domains' ? fs * 1.6 : String(c.title || '').length * fs * 0.48 * 0.72))) + 12) : 0;
      const padT = 12 + titleH + hdr;
      const labelW = showNames ? maxLabel * charW : 0;
      let padL = 10;
      if (opts.nodeText) for (const n of allNodesVisible(tree)) {
        if (!n.children.length || n.collapsed) continue;
        const t = opts.nodeText(n, null); if (t && t.text) padL = Math.max(padL, t.text.length * fs * 0.82 * 0.62 + 6);
      }
      W = Math.max(opts.width || 900, opts.minWidth ?? 320);
      const right = 6 + labelW + 12 + (colsW ? colsW + 4 : 0) + (bracketW ? bracketW + 6 : 0) + (legendW ? legendW + 14 : 0);
      const plotW = Math.max(60, (opts.width || 900) * 0.25, W - padL - right - 4);
      W = Math.max(W, padL + plotW + right + 4);              // names, columns and legend never overlap: the drawing widens
      H = Math.max(padT + nTips * rowH + (scaleOn ? 34 : 14), padT + legendH + 14);
      const xOf = (n) => padL + (phylo ? (maxDepth ? n._d / maxDepth : 0) : (maxLevel ? n._lv / maxLevel : 0)) * plotW;
      const xEnd = (n) => (n.collapsed ? (phylo ? padL + (maxDepth ? n._cd / maxDepth : 0) * plotW : padL + plotW) : xOf(n));
      const labelX0 = padL + plotW + 6, colsX0 = labelX0 + labelW + 12;
      let k = 0;
      (function place(n) {
        if (!n.children.length || n.collapsed) { n._y = padT + rowH / 2 + k++ * rowH; n._t0 = n._t1 = n._y; return; }
        n.children.forEach(place);
        n._y = (n.children[0]._y + n.children[n.children.length - 1]._y) / 2;
        n._t0 = n.children[0]._t0; n._t1 = n.children[n.children.length - 1]._t1;
      })(tree);
      if (opts.title) out.push(`<text x="10" y="${PT(12 + fs * 1.1)}" font-size="${PT(fs * 1.35)}" font-weight="600" fill="${th.ink}">${esc(opts.title)}</text>`);
      if (bandsOn) for (const n of allNodesVisible(tree)) {
        if (!n.color || n === tree || !n.children.length || n.collapsed) continue;
        const x0 = wedge ? 6 : xOf(n) - 5, y0 = n._t0 - rowH / 2 + 1, y1 = n._t1 + rowH / 2 - 1;
        out.push(`<rect x="${PT(x0)}" y="${PT(y0)}" width="${PT(labelX0 + labelW + 4 - x0)}" height="${PT(y1 - y0)}" rx="4" fill="${n.color}" fill-opacity="${fillOp(th)}" class="band"/>`);
      }
      if (inter) for (const n of visibleTips(tree)) out.push(`<rect x="0" y="${PT(n._y - rowH / 2)}" width="${PT(W)}" height="${PT(rowH)}" fill="transparent" class="row"${kAttr(n)}/>`);
      (function draw(n) {
        const x = xOf(n), y = n._y;
        geo.set(n, { x: n.children.length && !n.collapsed ? x : xEnd(n), y, x0: x });
        if (n.children.length && !n.collapsed) {
          const ys = n.children.map((c) => c._y), dd = PT((x - padL) / plotW);
          if (!curved) out.push(`<path d="M${PT(x)} ${PT(Math.min(...ys))}V${PT(Math.max(...ys))}" stroke="${branchCol(n)}" stroke-width="${lw}" fill="none" stroke-linecap="square" class="vc" data-d="${dd}"/>`);
          for (const c of n.children) {
            const xc = xOf(c), d = curved ? `M${PT(x)} ${PT(y)}C${PT(x)} ${PT(c._y)} ${PT(x + (xc - x) * 0.25)} ${PT(c._y)} ${PT(Math.max(x, xc))} ${PT(c._y)}` : `M${PT(x)} ${PT(c._y)}H${PT(xc)}`;
            out.push(`<path d="${d}" stroke="${branchCol(c)}" stroke-width="${lw}" fill="none" stroke-linecap="round" class="br"${kAttr(c)} data-d="${dd}"/>`);
            draw(c);
          }
          supMark(n, x, y, -3, -4, 'end', false);
          nodeNote(n, x, y, -3, fs * 0.95, 'end');
          if (inter) out.push(`<circle cx="${PT(x)}" cy="${PT(y)}" r="5" fill="transparent" class="hit"${kAttr(n)}/>`);
        } else {
          const xe = xEnd(n);
          if (n.collapsed) {
            const h = rowH * 0.42;
            out.push(`<path d="M${PT(x)} ${PT(y)}L${PT(xe)} ${PT(y - h)}L${PT(xe)} ${PT(y + h)}Z" fill="${nodeColor.get(n) || groupCol.get(n) || th.tri}" fill-opacity="0.55" stroke="${branchCol(n)}" stroke-width="${lw}" class="hit2"${kAttr(n)}/>`);
          }
          const lx = opts.align ? labelX0 : xe + 6;
          if (!showNames && !n.collapsed) {
            const hl = opts.highlight && opts.highlight(n);
            if (markOf(n)) tipMark(n, xe, y);
            else out.push(`<circle cx="${PT(xe)}" cy="${PT(y)}" r="${hl ? 4 : 1.8}" fill="${hl ? '#E69F00' : labelCol(n)}" class="tipdot"/>`);
            return;
          }
          if (opts.align && labelX0 - 4 > xe + 4) out.push(`<path d="M${PT(xe + 3)} ${PT(y)}H${PT(labelX0 - 3)}" stroke="${th.leader}" stroke-width="0.8" stroke-dasharray="1 2.5" class="lead"/>`);
          const txt = tipText(n), hl = opts.highlight && !n.collapsed && opts.highlight(n);
          if (hl) out.push(`<rect x="${PT(lx - 3)}" y="${PT(y - rowH / 2 + 1)}" width="${PT(String(txt).length * charW + 6)}" height="${PT(rowH - 2)}" fill="${th.hl}" rx="3"/>`);
          out.push(`<text x="${PT(lx)}" y="${PT(y)}" font-size="${fs}" fill="${labelCol(n)}" dominant-baseline="central" class="tip${hl ? ' hl' : ''}"${kAttr(n)}${boldAttr(n, hl)}>${labelSVG(txt, italic && !n.collapsed)}</text>`);
          tipMark(n, xe, y);
        }
      })(tree);
      // data columns
      let cxp = colsX0;
      for (const c of cols) {
        cxp += c.gap;
        if (c.title && c.type !== 'aln' && c.type !== 'domains') out.push(`<text x="${PT(cxp + c.w / 2)}" y="${PT(padT - 6)}" font-size="${PT(fs * 0.8)}" fill="${th.muted}" transform="rotate(-50 ${PT(cxp + c.w / 2)} ${PT(padT - 6)})" class="colh">${esc(c.title)}</text>`);
        if (c.type === 'bar') out.push(`<text x="${PT(cxp + c.w)}" y="${PT(padT - 6)}" font-size="${PT(fs * 0.7)}" fill="${th.faint}" text-anchor="end">${fmtNum(c.max)}</text>`);
        if (c.type === 'aln') {
          out.push(`<text x="${PT(cxp)}" y="${PT(padT - 6 - fs * 0.9)}" font-size="${PT(fs * 0.8)}" fill="${th.muted}" class="colh">${esc(c.title || 'Alignment')}</text>`);
          for (const t of c.ruler || []) out.push(`<path d="M${PT(cxp + (t.i + 0.5) * cellW)} ${PT(padT - 4)}V${PT(padT - 1)}" stroke="${th.faint}"/><text x="${PT(cxp + (t.i + 0.5) * cellW)}" y="${PT(padT - 6)}" font-size="${PT(fs * 0.65)}" fill="${th.faint}" text-anchor="middle">${esc(t.label)}</text>`);
          if (c.mark) out.push(`<rect x="${PT(cxp + c.mark[0] * cellW - 1)}" y="${PT(padT - 2)}" width="${PT((c.mark[1] - c.mark[0]) * cellW + 2)}" height="${PT(nTips * rowH + 3)}" rx="3" fill="none" stroke="${th.ink}" stroke-width="1"/>`);
        }
        if (c.type === 'domains') out.push(`<text x="${PT(cxp)}" y="${PT(padT - 6)}" font-size="${PT(fs * 0.8)}" fill="${th.muted}" class="colh">${esc(c.title || 'Domains')}</text>`);
        for (const n of visibleTips(tree)) {
          const y = n._y, l = n.collapsed ? null : n;
          if (c.type === 'strip') { const col = l ? c.color(l) : collapsedColor(n, c); if (col) out.push(`<rect x="${PT(cxp)}" y="${PT(y - rowH * 0.4)}" width="${c.w}" height="${PT(rowH * 0.8)}" rx="2" fill="${col}" class="cell"/>`); }
          else if (c.type === 'aln') {
            const s = l && c.seq(l); if (!s) continue;
            for (let i = 0; i < s.length; i++) {
              const ch = s[i], col = c.cell ? c.cell(ch, i) : null, xx = cxp + i * cellW;
              if (col && col[0]) out.push(`<rect x="${PT(xx)}" y="${PT(y - rowH / 2 + 0.5)}" width="${PT(cellW - 0.6)}" height="${PT(rowH - 1)}" fill="${col[0]}"/>`);
              if (ch !== '-') out.push(`<text x="${PT(xx + cellW / 2)}" y="${PT(y)}" font-size="${PT(Math.min(fs * 0.85, cellW * 1.3))}" font-family="Consolas, Menlo, monospace" text-anchor="middle" dominant-baseline="central" fill="${col && col[1] ? col[1] : th.muted}">${esc(ch)}</text>`);
            }
          } else if (c.type === 'domains') {
            const d = l && c.dom(l); if (!d || !d.len) continue;
            const k = c.w / Math.max(1, c.maxLen);
            out.push(`<path d="M${PT(cxp)} ${PT(y)}H${PT(cxp + d.len * k)}" stroke="${th.muted}" stroke-width="1.3" stroke-linecap="round" class="cell"/>`);
            for (const m of d.doms) {
              const x0 = cxp + (m.start - 1) * k, w = Math.max(2, (m.end - m.start + 1) * k);
              out.push(`<rect x="${PT(x0)}" y="${PT(y - rowH * 0.32)}" width="${PT(w)}" height="${PT(rowH * 0.64)}" rx="${PT(Math.min(4, rowH * 0.28))}" fill="${c.color(m.id)}" class="cell">${inter ? `<title>${esc(m.name)} (${esc(m.id)}): ${m.start}–${m.end}</title>` : ''}</rect>`);
            }
          } else if (l) {
            const v = c.value(l); if (v == null || !isFinite(v)) continue;
            const t = (v - c.min) / (c.max - c.min);
            if (c.type === 'heat') out.push(`<rect x="${PT(cxp)}" y="${PT(y - rowH / 2 + 1)}" width="${c.w}" height="${PT(rowH - 2)}" fill="${heatCol(t)}" class="cell"/>`);
            else out.push(`<rect x="${PT(cxp)}" y="${PT(y - rowH * 0.28)}" width="${PT(Math.max(0.8, t * c.w))}" height="${PT(rowH * 0.56)}" rx="1.5" fill="${(c.color && c.color(l)) || th.muted}" fill-opacity="0.7" class="cell"/>`);
          }
        }
        cxp += c.w + 6;
      }
      // clade names as brackets
      // (nested names get their own bracket column; names that would overlap are spread up and down)
      const bx = colsX0 + (colsW ? colsW + 4 : 0);
      const marks = named.map((n) => { const y0 = n._t0 - rowH / 2 + 3, y1 = n._t1 + rowH / 2 - 3; return { n, y0, y1, y: (y0 + y1) / 2, x: bx + tierOf.get(n) * TIER, nx: bx + outerTier.get(n) * TIER + 8 }; }).sort((p, q) => p.y - q.y);
      spread1D(marks, fs * 1.3, padT, H - 2);
      for (const m of marks) {
        out.push(`<path d="M${PT(m.x)} ${PT(m.y0)}V${PT(m.y1)}" stroke="${nodeColor.get(m.n) || th.ink}" stroke-width="2.5" stroke-linecap="round" class="brk"/>`);
        if (Math.abs(m.ly - m.y) > 1 || m.x < m.nx - 8) out.push(`<path d="M${PT(m.x + 2.5)} ${PT(m.y)}L${PT(m.nx - 3)} ${PT(m.ly)}" stroke="${th.muted}" stroke-width="0.8" fill="none" class="brkline"/>`);
        out.push(`<text x="${PT(m.nx)}" y="${PT(m.ly)}" font-size="${fs}" fill="${th.ink}" dominant-baseline="central" class="brkl">${esc(m.n.cladeLabel)}</text>`);
      }
      if (scaleOn) scaleBar(out, padL, H - 16, plotW / maxDepth, fs, th);
      if (blocks.length && !below) drawLegendBlocks(out, W - legendW, padT + fs * 0.4, blocks, fs, th, sMin, sMid, fmtNum);
    }
    if (below && blocks.length) {               // the legend under the drawing: blocks side by side, a new row when the width is used up
      const maxW = Math.max(W, opts.width || 0) - 6;
      let x = 10, y = H + fs * 0.6, rowHt = 0;
      for (const b of blocks) {
        b.titleLines = b.titleLines || (b.title ? wrapWords(b.title, LEGEND_CHARS) : []);
        for (const it of b.items || []) it.lines = it.lines || wrapWords(it.label, LEGEND_CHARS);
        const w = blockW(b), h = blockH(b);
        if (x > 10 && x + w > maxW) { x = 10; y += rowHt; rowHt = 0; }
        drawLegendBlocks(out, x, y + fs, [b], fs, th, sMin, sMid, fmtNum);
        x += w + fs * 1.5; rowHt = Math.max(rowHt, h);
      }
      H = y + rowHt;
    }
    const pathToRoot = makePathToRoot(layout, geo, parent, cx, cy, curved);
    for (const n of allNodes(tree)) { delete n._d; delete n._lv; delete n._a; delete n._a0; delete n._a1; delete n._y; delete n._t0; delete n._t1; delete n._cd; delete n._skipSup; delete n._x; delete n._y2; }
    const bg = opts.background === false ? '' : `<rect width="100%" height="100%" fill="${th.bg}" class="bg"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" width="${Math.ceil(W)}" height="${Math.ceil(H)}" font-family="${esc(family)}">${bg}${out.join('')}</svg>`;
    return { svg, index, width: W, height: H, pathToRoot, theme: th };
  }

  // nodes that are drawn (children of collapsed clades are hidden)
  function allNodesVisible(n, out = []) { out.push(n); if (!n.collapsed) n.children.forEach((c) => allNodesVisible(c, out)); return out; }
  function visibleTips(n, out = []) { if (!n.children.length || n.collapsed) out.push(n); else n.children.forEach((c) => visibleTips(c, out)); return out; }

  // SVG path from a node up to the root, following the drawn branches (for hover highlighting)
  function makePathToRoot(layout, geo, parent, cx, cy, curved) {
    return (node) => {
      let n = node, g = geo.get(n); if (!g) return '';
      const P = (r, a) => `${PT(cx + r * Math.cos(a))} ${PT(cy + r * Math.sin(a))}`;
      let d = layout === 'circular' ? `M${P(g.r, g.a)}` : `M${PT(g.x)} ${PT(g.y)}`;
      if (layout === 'rect' && g.x0 !== undefined && g.x0 !== g.x) d += `H${PT(g.x0)}`;
      while (parent.has(n)) {
        const p = parent.get(n), q = geo.get(p);
        if (curved && layout === 'circular') {
          const m = (q.r + g.r) / 2;
          d += `C${P(m, g.a)} ${P(m, q.a)} ${P(q.r, q.a)}`;
        } else if (curved && layout === 'rect') {
          d += `H${PT(Math.max(q.x, q.x + (g.x - q.x) * 0.25))}C${PT(q.x)} ${PT(g.y)} ${PT(q.x)} ${PT(g.y)} ${PT(q.x)} ${PT(q.y)}`;
        } else if (layout === 'circular') {
          d += `L${P(q.r, g.a)}`;
          if (Math.abs(q.a - g.a) > 1e-6) d += `A${PT(q.r)} ${PT(q.r)} 0 ${Math.abs(q.a - g.a) > Math.PI ? 1 : 0} ${q.a > g.a ? 1 : 0} ${P(q.r, q.a)}`;
        } else if (layout === 'rect') d += `H${PT(q.x)}V${PT(q.y)}`;
        else d += `L${PT(q.x)} ${PT(q.y)}`;
        n = p; g = q;
      }
      return d;
    };
  }

  function distanceDown(anc, leaf) {         // branch length from a node down to one of its leaves
    let best = 0;
    (function walk(n, d) { if (n === leaf) { best = d; return true; } for (const c of n.children) if (walk(c, d + (+c.len || 0))) return true; return false; })(anc, 0);
    return best;
  }
  function collapsedLabel(n, labelOf) {
    const k = leafCount(n);
    return n.cladeLabel ? `${n.cladeLabel} (${k})` : `${k} sequences`;
  }
  function scaleBar(out, x, y, pxPerUnit, fs, th) {
    const unit = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5].find((u) => u * pxPerUnit > 40) || 1;
    const w = unit * pxPerUnit;
    out.push(`<path d="M${x} ${y}H${PT(x + w)}" stroke="${th.ink}" stroke-width="1.2" class="scale"/>`,
      `<text x="${PT(x + w + 5)}" y="${y + 4}" font-size="${PT(fs * 0.85)}" fill="${th.muted}" class="scale">${unit} substitutions/site</text>`);
  }
  const LEGEND_CHARS = 30;
  function wrapWords(s, max) {                    // split a text into lines of at most about max characters, at spaces
    const lines = []; let cur = '';
    for (const w of String(s).split(' ')) { if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
    if (cur || !lines.length) lines.push(cur);
    return lines;
  }
  // a symbol centred on (x, y) with "radius" r, outlined in the background colour so it stands out on branches and bands
  function shapeSVG(shape, x, y, r, color, bg) {
    let d;
    if (shape === 'square') d = `M${PT(x - r * 0.85)} ${PT(y - r * 0.85)}h${PT(r * 1.7)}v${PT(r * 1.7)}h${PT(-r * 1.7)}Z`;
    else if (shape === 'triangle') d = `M${PT(x)} ${PT(y - r * 1.05)}L${PT(x + r * 1.05)} ${PT(y + r * 0.8)}L${PT(x - r * 1.05)} ${PT(y + r * 0.8)}Z`;
    else if (shape === 'diamond') d = `M${PT(x)} ${PT(y - r * 1.15)}L${PT(x + r * 1.0)} ${PT(y)}L${PT(x)} ${PT(y + r * 1.15)}L${PT(x - r * 1.0)} ${PT(y)}Z`;
    else if (shape === 'star') {
      const pts = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.55 : r * 1.25; pts.push(`${PT(x + rr * Math.cos(a))} ${PT(y + rr * Math.sin(a))}`); }
      d = 'M' + pts.join('L') + 'Z';
    } else d = `M${PT(x - r)} ${PT(y)}a${PT(r)} ${PT(r)} 0 1 0 ${PT(2 * r)} 0a${PT(r)} ${PT(r)} 0 1 0 ${PT(-2 * r)} 0Z`;   // circle
    return `<path d="${d}" fill="${color}" stroke="${bg}" stroke-width="0.8" stroke-linejoin="round"/>`;
  }
  function drawLegendBlocks(out, x, y, blocks, fs, th, sMin, sMid, fmtNum) {
    let yy = y;
    for (const b of blocks) {
      if (b.title) {
        (b.titleLines || [b.title]).forEach((t, i) => { if (i) yy += fs * 1.2; out.push(`<text x="${PT(x)}" y="${PT(yy)}" font-size="${fs}" font-weight="600" fill="${th.ink}">${esc(t)}</text>`); });
        yy += fs * 0.4;
      }
      for (const it of b.items || []) {
        yy += fs * 1.45;
        if (it.shape) out.push(shapeSVG(it.shape, x + fs * 0.45, yy - fs * 0.3, Math.max(2.6, fs * 0.36), it.color, th.bg));
        else out.push(`<rect x="${PT(x)}" y="${PT(yy - fs * 0.75)}" width="${PT(fs * 0.9)}" height="${PT(fs * 0.9)}" rx="2" fill="${it.color}"/>`);
        (it.lines || [it.label]).forEach((t, i) => { if (i) yy += fs * 1.15; out.push(`<text x="${PT(x + fs * 1.3)}" y="${PT(yy - fs * 0.3)}" font-size="${fs}" fill="${th.ink}" dominant-baseline="central"${it.bold ? ' font-weight="700"' : ''}>${esc(t)}</text>`); });
      }
      if (b.dots) {
        const r = Math.max(2.2, fs * 0.24);
        yy += fs * 1.45;
        out.push(`<circle cx="${PT(x + fs * 0.45)}" cy="${PT(yy - fs * 0.3)}" r="${PT(r)}" fill="${th.ink}"/><text x="${PT(x + fs * 1.3)}" y="${PT(yy - fs * 0.3)}" font-size="${fs}" fill="${th.ink}" dominant-baseline="central">≥ ${sMin}</text>`);
        yy += fs * 1.45;
        out.push(`<circle cx="${PT(x + fs * 0.45)}" cy="${PT(yy - fs * 0.3)}" r="${PT(r - 0.3)}" fill="${th.bg}" stroke="${th.ink}" stroke-width="1.1"/><text x="${PT(x + fs * 1.3)}" y="${PT(yy - fs * 0.3)}" font-size="${fs}" fill="${th.ink}" dominant-baseline="central">≥ ${sMid} and &lt; ${sMin}</text>`);
      }
      if (b.gradient) {
        yy += fs * 0.9;
        for (let i = 0; i < 10; i++) out.push(`<rect x="${PT(x + i * fs * 0.6)}" y="${PT(yy)}" width="${PT(fs * 0.6 + 0.3)}" height="${PT(fs * 0.7)}" fill="${mix(th.heat[0], th.heat[1], i / 9)}"/>`);
        out.push(`<text x="${PT(x)}" y="${PT(yy + fs * 1.6)}" font-size="${PT(fs * 0.8)}" fill="${th.muted}">${fmtNum(b.gradient[0])}</text><text x="${PT(x + fs * 6)}" y="${PT(yy + fs * 1.6)}" font-size="${PT(fs * 0.8)}" fill="${th.muted}" text-anchor="end">${fmtNum(b.gradient[1])}</text>`);
        yy += fs * 1.3;
      }
      yy += fs * 2;
    }
  }

  // Small picture of a tree for the gallery (drawn in the current text colour).
  function thumbnail(tree, w = 200, h = 90) {
    const pos = new Map(); let nT = 0, maxD = 0;
    (function lay(n, d) {
      if (!n.children.length) { pos.set(n, { d, y: nT++ }); maxD = Math.max(maxD, d); return; }
      n.children.forEach((c) => lay(c, d + (+c.len || 0)));
      pos.set(n, { d, y: (pos.get(n.children[0]).y + pos.get(n.children[n.children.length - 1]).y) / 2 });
    })(tree, 0);
    const X = (p) => 3 + (maxD ? p.d / maxD : 0) * (w - 6), Y = (p) => 3 + (nT > 1 ? p.y / (nT - 1) : 0.5) * (h - 6);
    const seg = [];
    (function draw(n) {
      if (!n.children.length) return;
      const p = pos.get(n), ys = n.children.map((c) => Y(pos.get(c)));
      seg.push(`M${PT(X(p))} ${PT(Math.min(...ys))}V${PT(Math.max(...ys))}`);
      for (const c of n.children) { const q = pos.get(c); seg.push(`M${PT(X(p))} ${PT(Y(q))}H${PT(X(q))}`); draw(c); }
    })(tree);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${seg.join('')}" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // A copy of the tree in which branches with support below `min` (0–100) are contracted into
  // multifurcations (the view only; the tree itself is not changed). Copies keep a link (_orig).
  function contract(tree, min) {
    const scale = supportScale(tree);
    function walk(n) {
      const c = Object.assign({}, n, { children: [], _orig: n });
      const add = (child, extra, inheritColor) => {
        const v = supportValue(child, scale);
        if (child.children.length && !child.collapsed && v != null && v < min) {
          for (const g of child.children) add(g, extra + (+child.len || 0), inheritColor || child.color);
        } else {
          const cc = walk(child); cc.len = (+child.len || 0) + extra;
          if (inheritColor && !cc.color) cc.color = inheritColor;
          c.children.push(cc);
        }
      };
      for (const ch of n.children) add(ch, 0, null);
      return c;
    }
    return walk(tree);
  }

  const api = { parseNewick, toNewick, reroot, midpointRoot, ladderize, leaves, leafCount, allNodes, parentMap, clone,
    supportScale, supportValue, render, thumbnail, contract, italicParts, shapeSVG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TreeKit = api;
})(typeof self !== 'undefined' ? self : this);
