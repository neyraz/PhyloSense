/* __APP_NAME__ – main application code.
   Sections: 1 utilities · 2 project state · 3 engines · 4 sequences · 5 alignment ·
             6 tree building · 7 tree viewer · 8 colouring by table · 9 export ·
             10 project files · 11 start-up */
(() => {
  'use strict';
  const PAGE_SOURCE = document.documentElement.outerHTML;   // this page as it was loaded (copied into double-click session files)
  const APP = { name: '__APP_NAME__', version: '__APP_VERSION__', url: '__APP_URL__' };
  const VERSIONS = { mafft: '7.525', iqtree: '3.1.4', fasttree: '2.2.0' };

  // ===================== 1. utilities =====================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pill = (cls, t) => `<span class="pill ${cls}">${esc(t)}</span>`;
  const fmtTime = (s) => (s < 60 ? (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s' : Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s');
  const embedded = (id) => $(id).textContent;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fileSafe = (s) => (s || 'project').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'project';
  let toastTimer = null;
  function toast(msg, ms = 2600) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
  function download(filename, content, type = 'text/plain') {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function hashString(s) {                       // small fast hash (to notice changed inputs)
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + ':' + s.length;
  }
  // Group colour palettes. Groups get the colours in this order; groups beyond the last colour are grey ("other").
  // Colours are copied from their sources: Okabe & Ito; Paul Tol's tol-colors 2.2; ColorBrewer and Tableau as in
  // matplotlib 3.11; the journal-inspired sets as collected in the ggsci R package (Nan Xiao); the Office theme
  // files; viridis and cividis from matplotlib. Left out on purpose: greys that look like the "other" grey
  // (Tol's greys, Set2 #B3B3B3, Lancet #ADB6B6, Tableau 20 #C7C7C7) and near-black (AAAS and Lancet #1B1919),
  // which looks like the branches and disappears on the dark background.
  // A palette with `ramp` is ordered (dark to light): it is spread evenly over however many groups there are.
  const PALETTE_LIST = [
    { id: 'cb', name: 'Okabe–Ito (default)', group: 'Colour-blind safe', colors: ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00', '#882255', '#44AA99', '#999933', '#332288', '#AA4499', '#DDCC77'] },
    { id: 'tolBright', name: 'Tol Bright', group: 'Colour-blind safe', colors: ['#4477AA', '#EE6677', '#228833', '#CCBB44', '#66CCEE', '#AA3377'] },
    { id: 'tolMuted', name: 'Tol Muted', group: 'Colour-blind safe', colors: ['#CC6677', '#332288', '#DDCC77', '#117733', '#88CCEE', '#882255', '#44AA99', '#999933', '#AA4499'] },
    { id: 'tolLight', name: 'Tol Light (pale, for shading)', group: 'Colour-blind safe', colors: ['#77AADD', '#EE8866', '#EEDD88', '#FFAABB', '#99DDFF', '#44BB99', '#BBCC33', '#AAAA00'] },
    { id: 'viridis', name: 'Viridis (ordered)', group: 'Colour-blind safe', ramp: ['#440154', '#471365', '#482475', '#463480', '#414487', '#3B528B', '#355F8D', '#2F6C8E', '#2A788E', '#25848E', '#21918C', '#1E9C89', '#22A884', '#2FB47C', '#44BF70', '#5EC962', '#7AD151', '#9BD93C', '#BDDF26', '#DFE318', '#FDE725'] },
    { id: 'cividis', name: 'Cividis (ordered)', group: 'Colour-blind safe', ramp: ['#00224E', '#002B62', '#083370', '#243C6E', '#35456C', '#434E6C', '#4F576C', '#5B606E', '#666970', '#727274', '#7D7C78', '#888578', '#948E77', '#A19975', '#AEA371', '#BCAE6C', '#C8B866', '#D6C35D', '#E5CF52', '#F3DB42', '#FEE838'] },
    { id: 'npg', name: 'Nature style (NPG)', group: 'Journal styles', colors: ['#E64B35', '#4DBBD5', '#00A087', '#3C5488', '#F39B7F', '#8491B4', '#91D1C2', '#DC0000', '#7E6148', '#B09C85'] },
    { id: 'aaas', name: 'Science style (AAAS)', group: 'Journal styles', colors: ['#3B4992', '#EE0000', '#008B45', '#631879', '#008280', '#BB0021', '#5F559B', '#A20056', '#808180'] },
    { id: 'nejm', name: 'NEJM style', group: 'Journal styles', colors: ['#BC3C29', '#0072B5', '#E18727', '#20854E', '#7876B1', '#6F99AD', '#FFDC91', '#EE4C97'] },
    { id: 'lancet', name: 'Lancet style', group: 'Journal styles', colors: ['#00468B', '#ED0000', '#42B540', '#0099B4', '#925E9F', '#FDAF91', '#AD002A'] },
    { id: 'jama', name: 'JAMA style', group: 'Journal styles', colors: ['#374E55', '#DF8F44', '#00A1D5', '#B24745', '#79AF97', '#6A6599', '#80796B'] },
    { id: 'jco', name: 'JCO style', group: 'Journal styles', colors: ['#0073C2', '#EFC000', '#868686', '#CD534C', '#7AA6DC', '#003C67', '#8F7700', '#3B3B3B', '#A73030', '#4A6990'] },
    { id: 'bmj', name: 'BMJ', group: 'Journal styles', colors: ['#2A6EBB', '#F0AB00', '#C50084', '#7D5CC6', '#E37222', '#69BE28', '#00B2A9', '#CD202C', '#747678'] },
    { id: 'frontiers', name: 'Frontiers', group: 'Journal styles', colors: ['#D51317', '#F39200', '#EFD500', '#95C11F', '#007B3D', '#31B7BC', '#0094CD', '#164194', '#6F286A', '#706F6F'] },
    { id: 'tab10', name: 'Tableau 10 (matplotlib, D3)', group: 'Charts and slides', colors: ['#1F77B4', '#FF7F0E', '#2CA02C', '#D62728', '#9467BD', '#8C564B', '#E377C2', '#7F7F7F', '#BCBD22', '#17BECF'] },
    { id: 'tab20', name: 'Tableau 20 (dark and light pairs)', group: 'Charts and slides', colors: ['#1F77B4', '#AEC7E8', '#FF7F0E', '#FFBB78', '#2CA02C', '#98DF8A', '#D62728', '#FF9896', '#9467BD', '#C5B0D5', '#8C564B', '#C49C94', '#E377C2', '#F7B6D2', '#7F7F7F', '#BCBD22', '#DBDB8D', '#17BECF', '#9EDAE5'] },
    { id: 'set1', name: 'ColorBrewer Set1', group: 'Charts and slides', colors: ['#E41A1C', '#377EB8', '#4DAF4A', '#984EA3', '#FF7F00', '#FFFF33', '#A65628', '#F781BF', '#999999'] },
    { id: 'set2', name: 'ColorBrewer Set2 (soft)', group: 'Charts and slides', colors: ['#66C2A5', '#FC8D62', '#8DA0CB', '#E78AC3', '#A6D854', '#FFD92F', '#E5C494'] },
    { id: 'dark2', name: 'ColorBrewer Dark2', group: 'Charts and slides', colors: ['#1B9E77', '#D95F02', '#7570B3', '#E7298A', '#66A61E', '#E6AB02', '#A6761D', '#666666'] },
    { id: 'paired', name: 'ColorBrewer Paired', group: 'Charts and slides', colors: ['#A6CEE3', '#1F78B4', '#B2DF8A', '#33A02C', '#FB9A99', '#E31A1C', '#FDBF6F', '#FF7F00', '#CAB2D6', '#6A3D9A', '#FFFF99', '#B15928'] },
    { id: 'office', name: 'Office (2023 and later)', group: 'Charts and slides', colors: ['#156082', '#E97132', '#196B24', '#0F9ED5', '#A02B93', '#4EA72E'] },
    { id: 'office13', name: 'Office 2013–2022', group: 'Charts and slides', colors: ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47'] },
    { id: 'observable', name: 'Observable 10', group: 'Charts and slides', colors: ['#4269D0', '#EFB118', '#FF725C', '#6CC5B0', '#3CA951', '#FF8AB7', '#A463F2', '#97BBF5', '#9C6B4E', '#9498A0'] },
    { id: 'vivid', name: 'Vibrant', group: 'Charts and slides', colors: ['#0077BB', '#EE7733', '#009988', '#EE3377', '#33BBEE', '#CC3311', '#AA3377', '#77AA22', '#BB8800', '#5566CC'] },
  ];
  const PALETTES = Object.fromEntries(PALETTE_LIST.map((p) => [p.id, p]));
  const RAMP_END = 0.9;                // ordered palettes stop before the palest yellow, so coloured names stay readable
  function rampColor(stops, t) {       // colour at t (0–1) along a list of stops
    const x = Math.max(0, Math.min(1, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
    const a = stops[i].match(/\w\w/g).map((h) => parseInt(h, 16)), b = stops[i + 1].match(/\w\w/g).map((h) => parseInt(h, 16));
    return toHex(a.map((v, k) => Math.round(v + (b[k] - v) * f))).toUpperCase();
  }
  const MAX_GROUP_COLOURS = 12;
  // colours for k groups with the chosen palette (fewer than k when the palette runs out)
  function groupColors(k) {
    const p = PALETTES[curPaletteId] || PALETTES.cb;
    if (!p.ramp) return p.colors.slice(0, k);
    const n = Math.min(k, MAX_GROUP_COLOURS);
    return Array.from({ length: n }, (_, i) => rampColor(p.ramp, n > 1 ? (i / (n - 1)) * RAMP_END : 0));
  }
  let curPaletteId = 'cb', PALETTE = PALETTES.cb.colors;  // PALETTE: the colours offered when colouring by hand
  const OTHER = '#BBBBBB';
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const hex6 = (c) => (/^#[0-9a-f]{3}$/i.test(c) ? '#' + [...c.slice(1)].map((x) => x + x).join('') : /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffffff');
  const icon = (id, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const reducedMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const UNTITLED = 'Untitled session';         // the name of a new session until it is renamed
  const store = {             // small settings kept in this browser (works without it, too)
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage not available */ } },
  };
  // settings saved by the earlier name of this app (Cladex) carry over once
  try { for (const k of ['-theme', '-styles']) if (localStorage.getItem(APP.name + k) == null && localStorage.getItem('Cladex' + k) != null) localStorage.setItem(APP.name + k, localStorage.getItem('Cladex' + k)); } catch (e) { /* storage not available */ }
  const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');

  // ---- light / dark colour theme (follows the computer unless chosen) ----
  const THEME_KEY = APP.name + '-theme';
  function applyTheme() {
    const pref = store.get(THEME_KEY, 'auto');
    const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const b = $('btnTheme');
    if (b) { b.innerHTML = icon(dark ? 'sun' : 'moon'); b.title = `Switch to ${dark ? 'light' : 'dark'} mode` + (pref === 'auto' ? ' (now following your computer)' : ' · right-click: follow your computer'); b.setAttribute('aria-label', b.title); }
  }
  function themeChanged() {
    applyTheme();
    if (P) { renderSeqs(); if (!$('tab-aln').hidden && P.alignment) { drawOverview(); drawDetail(); } renderRuns(); drawLive(); if (!$('tab-home').hidden) renderHome(); }
  }

  // ===================== 2. project state =====================
  let P = null;                // the open project (saved to file as JSON)
  let dirty = false;
  let undoStacks = new Map();    // run id -> earlier tree versions (not saved); one map per open session
  function newProject() {
    return { format: 'phylo-tree-builder-project', formatVersion: 1, app: APP.name + ' ' + APP.version,
      name: UNTITLED, seqType: 'protein', seqTypeSetByUser: false, seqs: [], nextId: 1,
      alignment: null, trim: { on: true, pct: 50 }, runs: [], nextRun: 1, currentRun: null,
      view: defaultView(), meta: null, motifs: [], styles: [], alnView: defaultAlnView() };
  }
  function defaultView() {
    return { layout: 'rect', phylo: true, style: 'publication', support: 'dots', supMin: 95, supMid: 70, font: 12, italic: true, align: false,
      nameColors: true, columns: [], contract: 0, aln: { on: false, win: 'view', width: 40 },
      curved: false, cladeFill: 'band', names: true, palette: 'cb' };
  }
  function defaultAlnView() { return { scheme: 'identity', ref: '', start: 0 }; }
  function markDirty() { dirty = true; afterChange(); }
  let running = { aln: null, tree: null };     // what is running now in the session shown (shown in the step bar)

  // ===================== 3. engines (Web Workers) =====================
  // Each engine runs in its own worker built from the scripts embedded in this page.
  function b64ToBytes(b64) { const bin = atob(b64.trim()); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  function makeEngine(name, scriptIds, wasmId, chipId) {
    const url = URL.createObjectURL(new Blob(scriptIds.map((id) => embedded(id) + '\n'), { type: 'text/javascript' }));
    const gz = wasmId ? b64ToBytes(embedded(wasmId)) : null;
    const eng = { name, ready: false, busy: false, worker: null, job: null };
    const chip = chipId ? $(chipId) : null;
    const setChip = (cls, title) => { if (chip) { chip.className = 'eng ' + cls; chip.title = title; } };
    eng.start = () => {
      eng.ready = false;
      setChip('', name + ': loading');
      eng.worker = new Worker(url);
      eng.worker.onerror = (e) => { setChip('err', name + ': ' + (e.message || 'error')); if (eng.job) { eng.job.reject(new Error(e.message || 'engine error')); eng.job = null; } };
      eng.worker.onmessage = (ev) => {
        const m = ev.data, job = eng.job;
        if (m.type === 'ready') { eng.ready = true; setChip('ok', `${name} ready (${(m.size / 1048576).toFixed(1)} MB)`); return; }
        if (m.type === 'fatal') { setChip('err', name + ' could not load: ' + m.text); return; }
        if (!job) return;
        if (m.type === 'log' && job.onLog) job.onLog(m.text);
        else if (m.type === 'progress' && job.onProgress) job.onProgress(m.text);
        else if (m.type === 'step' && job.onStep) job.onStep(m.program);
        else if (m.type === 'early' && job.onEarly) job.onEarly(m);
        else if (m.type === 'done') { eng.job = null; eng.busy = false; setChip('ok', name + ' ready'); job.resolve(m); }
        else if (m.type === 'error') { eng.job = null; eng.busy = false; setChip('ok', name + ' ready'); job.reject(new Error(m.text)); }
      };
      eng.worker.postMessage({ type: 'init', gz: gz ? gz.slice().buffer : null });
    };
    eng.run = async (msg, handlers = {}) => {
      for (let i = 0; i < 200 && !eng.ready; i++) await sleep(100);
      if (!eng.ready) throw new Error(name + ' is not ready.');
      if (eng.busy) throw new Error(name + ' is already running.');
      eng.busy = true; setChip('busy', name + ' running');
      return new Promise((resolve, reject) => { eng.job = Object.assign({ resolve, reject }, handlers); eng.worker.postMessage(Object.assign({ type: 'run' }, msg)); });
    };
    eng.stop = () => {
      if (eng.job) { const j = eng.job; eng.job = null; j.reject(new Error('stopped')); }
      eng.busy = false; eng.worker.terminate(); eng.start();
    };
    return eng;
  }
  const engines = {
    mafft: makeEngine('MAFFT', ['src-shared', 'src-mafft-glue', 'src-mafft-driver', 'src-mafft-runner'], 'wasm-mafft', 'engMAFFT'),
    iqtree: makeEngine('IQ-TREE', ['src-shared', 'src-iq-glue', 'src-iq-runner'], 'wasm-iq', 'engIQTREE'),
    fasttree: makeEngine('FastTree', ['src-shared', 'src-ft-glue', 'src-ft-runner'], 'wasm-ft', 'engFastTree'),
    nj: makeEngine('NJ', ['src-nj'], null, null),
  };

  // ===================== 4. sequences =====================
  const PROT_OK = 'ACDEFGHIKLMNPQRSTVWYBZJUOX*-.';
  const DNA_OK = 'ACGTURYKMSWBDHVN-.';
  function parseFasta(text) {
    const recs = [];
    const t = text.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
    if (!t.trim()) return recs;
    if (!t.trimStart().startsWith('>')) {               // plain sequence without a header
      const seq = t.replace(/[^A-Za-z*\-.]/g, '');
      if (seq) recs.push({ header: 'sequence', seq });
      return recs;
    }
    for (const block of t.split(/^>/m).slice(1)) {
      const nl = block.indexOf('\n');
      const header = (nl < 0 ? block : block.slice(0, nl)).trim();
      const seq = (nl < 0 ? '' : block.slice(nl + 1)).replace(/[\s\d]/g, '');
      recs.push({ header, seq });
    }
    return recs;
  }
  // Turn a FASTA header into a short, readable tree label (+ description).
  function nameFromHeader(h, source) {
    let m = h.match(/^(sp|tr)\|([^|]+)\|(\S+)\s*(.*)$/);              // UniProt
    if (m) {
      const acc = m[2], rest = m[4];
      const os = (rest.match(/OS=(.+?)(?= OX=| GN=| PE=| SV=|$)/) || [])[1] || '';
      const gn = (rest.match(/GN=(\S+)/) || [])[1] || m[3].split('_')[0];
      const org = os.replace(/\s*\(.*$/, '').split(/\s+/).slice(0, 2).join(' ');
      return { name: [org, gn, '(' + acc + ')'].filter(Boolean).join(' '), desc: rest.replace(/\s*(OX|PE|SV)=\S+/g, ''), acc, taxid: (rest.match(/OX=(\d+)/) || [])[1] };
    }
    m = h.match(/^(\S+)\s+(.*?)\s*\[([^\]]+)\]\s*$/);                  // NCBI protein: "WP_x.1 name [Organism]"
    if (m && source === 'NCBI') {
      const org = m[3].split(/\s+/).slice(0, 2).join(' ');
      return { name: org + ' (' + m[1] + ')', desc: m[2] + ' [' + m[3] + ']', acc: m[1] };
    }
    const sp = h.indexOf(' ');
    return sp < 0 ? { name: h || 'sequence', desc: '' } : { name: h.slice(0, sp), desc: h.slice(sp + 1) };
  }
  function addRecords(recs, source) {
    let added = 0;
    for (const r of recs) {
      let seq = r.seq.toUpperCase().replace(/\*+$/, '');
      const nd = nameFromHeader(r.header, source);
      const rec = { id: 's' + P.nextId++, name: nd.name, desc: nd.desc, seq, include: true, source };
      if (nd.acc) rec.acc = nd.acc;
      if (nd.taxid || r.taxid) rec.taxid = String(nd.taxid || r.taxid);
      P.seqs.push(rec);
      added++;
    }
    if (added) {
      if (!P.seqTypeSetByUser) P.seqType = guessType(P.seqs);
      markDirty(); renderSeqs(); updateTabs(); fillTreeOptions();
    }
    return added;
  }
  function guessType(seqs) {
    let nuc = 0, all = 0;
    for (const s of seqs) for (let i = 0; i < s.seq.length && i < 5000; i++) { const c = s.seq[i]; if (c === '-' || c === '.') continue; all++; if ('ACGTUN'.includes(c)) nuc++; }
    if (!all || nuc / all < 0.9) return 'protein';
    // coding if lengths are mostly multiples of 3 and translations have no internal stops
    const sample = seqs.slice(0, 50);
    const coding = sample.filter((s) => { const d = s.seq.replace(/[-.]/g, ''); if (d.length % 3) return false; const t = translate(d).prot; return t.length > 30 && !t.slice(0, -1).includes('*'); }).length;   // a final stop codon is fine
    return coding >= Math.max(1, sample.length * 0.8) ? 'coding' : 'dna';
  }
  const included = () => P.seqs.filter((s) => s.include);
  const isDNA = () => P.seqType !== 'protein';

  // genetic code (standard; identical to the bacterial code 11 for internal codons)
  const CODE = (() => {
    const b = 'TCAG', aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', m = {};
    let i = 0; for (const x of b) for (const y of b) for (const z of b) m[x + y + z] = aa[i++];
    return m;
  })();
  function translate(dna) {
    const s = dna.toUpperCase().replace(/U/g, 'T');
    let prot = '';
    for (let i = 0; i + 3 <= s.length; i += 3) prot += CODE[s.slice(i, i + 3)] || 'X';
    return { prot, rest: s.length % 3 };
  }

  function seqIssues() {
    const inc = P.seqs;
    const issues = new Map(inc.map((s) => [s.id, []]));
    const lens = inc.filter((s) => s.include).map((s) => s.seq.replace(/[-.]/g, '').length).sort((a, b) => a - b);
    const median = lens.length ? lens[Math.floor(lens.length / 2)] : 0;
    const okChars = isDNA() ? DNA_OK : PROT_OK;
    const seenSeq = new Map(), seenName = new Map();
    inc.forEach((s, i) => {
      const list = issues.get(s.id), plain = s.seq.replace(/[-.]/g, '');
      if (!plain.length) list.push('empty');
      const bad = [...new Set([...s.seq].filter((c) => !okChars.includes(c)))];
      if (bad.length) list.push('unusual letters: ' + bad.slice(0, 5).join(''));
      if (!isDNA() && plain.slice(0, -1).includes('*')) list.push('stop (*) inside');
      if (median && plain.length < 0.5 * median) list.push('short');
      if (P.seqType === 'coding') {
        if (plain.length % 3) list.push('length not ×3');
        else if (translate(plain).prot.slice(0, -1).includes('*')) list.push('internal stop codon');
      }
      const key = plain.toUpperCase();
      if (seenSeq.has(key)) list.push('identical to #' + (seenSeq.get(key) + 1)); else seenSeq.set(key, i);
      const nk = s.name.trim().toLowerCase();
      if (seenName.has(nk)) list.push('same name as #' + (seenName.get(nk) + 1)); else seenName.set(nk, i);
    });
    return issues;
  }

  function organismOf(s) {                    // organism from UniProt (OS=…) or NCBI ([…]) descriptions
    const d = s.desc || '';
    const m = d.match(/OS=(.+?)(?= OX=| GN=| PE=| SV=|$)/) || d.match(/\[([^\]]+)\]\s*$/);
    return m ? m[1].replace(/\s*\(.*$/, '').split(/\s+/).slice(0, 2).join(' ') : '';
  }
  function sourceBadge(src) {
    const t = String(src || '');
    const [ic, label] = t === 'UniProt' ? ['db', 'UniProt'] : t === 'NCBI' ? ['db', 'NCBI'] : t.startsWith('file') ? ['file', 'File'] : t === 'example' ? ['flask', 'Example'] : ['clip', 'Pasted'];
    return `<span class="badge" title="${esc(t)}">${icon(ic)}${label}</span>`;
  }
  function drawLengthHistogram(lens, median) {
    const el = $('seqHist');
    if (lens.length < 4) { el.innerHTML = ''; return; }
    const min = Math.min(...lens), max = Math.max(...lens);
    const nb = Math.max(6, Math.min(40, Math.round(Math.sqrt(lens.length) * 2.5))), w = (max - min) / nb || 1;
    const bins = new Array(nb).fill(0);
    for (const L of lens) bins[Math.min(nb - 1, Math.floor((L - min) / w))]++;
    const top = Math.max(...bins), W = Math.max(300, el.clientWidth || 600), H = 58, bw = W / nb, short = 0.5 * median, unit = isDNA() ? 'bp' : 'aa';
    let g = '';
    bins.forEach((c, i) => {
      if (!c) return;
      const lo = min + i * w, h = Math.max(2, c / top * (H - 16));
      g += `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - 14 - h).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="${lo + w <= short ? 'hshort' : 'hbar'}"><title>${Math.round(lo)}–${Math.round(lo + w)} ${unit}: ${c} sequence${c > 1 ? 's' : ''}</title></rect>`;
    });
    const xm = (median - min) / (max - min || 1) * W;
    g += `<path d="M${xm.toFixed(1)} 0V${H - 14}" class="hmed"/><text x="${Math.min(W - 90, xm + 5).toFixed(1)}" y="10">median ${median} ${unit}</text>`;
    g += `<text x="0" y="${H - 2}">${min}</text><text x="${W}" y="${H - 2}" text-anchor="end">${max} ${unit}</text>`;
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distribution of sequence lengths">${g}</svg>`;
  }
  function renderSeqs() {
    $('seqType').value = P.seqType;
    const n = P.seqs.length, inc = included();
    $('seqEmpty').hidden = !!n; $('seqMain').hidden = !n;
    const plainLen = (s) => s.seq.replace(/[-.]/g, '').length;
    const lens = inc.map(plainLen);
    $('seqSummary').textContent = !n ? 'No sequences yet.' :
      `${n} sequences (${inc.length} selected) · ${lens.length ? Math.min(...lens) + '–' + Math.max(...lens) : 0} ${isDNA() ? 'bp' : 'aa'}`;
    const issues = seqIssues();
    const sorted = [...lens].sort((x, y) => x - y), median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    const maxLen = Math.max(1, ...P.seqs.map(plainLen));
    const rows = P.seqs.map((s, i) => {
      const iss = issues.get(s.id), L = plainLen(s), grp = groupOfSeq(s), org = organismOf(s);
      const chip = grp ? `<span class="chip" title="${esc(P.meta.headers[P.meta.col] + ': ' + grp.value)}"><i class="dot" style="background:${grp.color}"></i>${esc(grp.value)}</span>`
        : org ? `<span class="chip"><i>${esc(org)}</i></span>` : '<span class="small muted">–</span>';
      return `<tr data-id="${s.id}" class="${s.include ? '' : 'off'}"><td><input type="checkbox" class="inc" ${s.include ? 'checked' : ''}></td>` +
        `<td class="num muted">${i + 1}</td><td><input type="text" class="nm" value="${esc(s.name)}"></td>` +
        `<td class="lencell"><span class="lenbar${iss.includes('short') ? ' short' : ''}"><i style="width:${(100 * L / maxLen).toFixed(1)}%"></i></span>${L}</td>` +
        `<td>${chip}</td><td>${sourceBadge(s.source)}</td><td class="desc" title="${esc(s.desc)}">${esc(s.desc || '')}</td>` +
        `<td>${iss.length ? `<span class="iss" title="${esc(iss.join('\n'))}">${icon('warn')} ${esc(iss[0])}${iss.length > 1 ? ` +${iss.length - 1}` : ''}</span>` : `<span class="okmark" title="No problems found">${icon('check')}</span>`}</td></tr>`;
    });
    $('seqBody').innerHTML = rows.join('');
    drawLengthHistogram(lens, median);
    // summary of problems among selected sequences
    const lines = [];
    const count = (pred) => inc.filter((s) => issues.get(s.id).some(pred)).length;
    const c1 = count((x) => x.startsWith('identical')); if (c1) lines.push(`${c1} selected sequence(s) are identical to another one. Identical sequences are fine but add nothing to the tree; "Remove duplicates" keeps the first copy.`);
    const c2 = count((x) => x === 'short'); if (c2) lines.push(`${c2} sequence(s) are less than half the median length (fragments can be placed less reliably).`);
    const c3 = count((x) => x.startsWith('unusual')); if (c3) lines.push(`${c3} sequence(s) contain letters that are unusual for ${isDNA() ? 'DNA' : 'protein'}; check the sequence type above.`);
    const c4 = count((x) => x.startsWith('same name')); if (c4) lines.push(`${c4} sequence(s) share a name with another one; edit the names so you can tell them apart in the tree.`);
    const c5 = count((x) => x.includes('stop')); if (c5) lines.push(`${c5} sequence(s) contain stop codons inside the sequence.`);
    const c6 = count((x) => x === 'length not ×3'); if (c6) lines.push(`${c6} sequence(s) have a length that is not a multiple of 3; the extra bases at the end will be ignored for codon-aware alignment.`);
    if (inc.length && inc.length < 4) lines.push('Select at least 4 sequences to build a meaningful tree.');
    $('seqIssues').innerHTML = lines.map((l) => `<li>${esc(l)}</li>`).join('');
    $('seqIssues').hidden = !lines.length;
    $('goAlign').disabled = inc.length < 2;
    $('btnUseAsIs').hidden = !looksAligned();
    updateTabs();
  }
  $('seqBody').addEventListener('change', (e) => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const s = P.seqs.find((x) => x.id === tr.dataset.id); if (!s) return;
    if (e.target.classList.contains('inc')) { s.include = e.target.checked; renderSeqs(); }
    else if (e.target.classList.contains('nm')) { s.name = e.target.value.trim() || s.id; renderSeqs(); renderTree(); renderAlignment(); }
    markDirty(); refreshAlignmentState();
  });
  $('seqType').onchange = () => { P.seqType = $('seqType').value; P.seqTypeSetByUser = true; markDirty(); renderSeqs(); refreshAlignmentState(); fillTreeOptions(); };
  $('btnAll').onclick = () => { P.seqs.forEach((s) => (s.include = true)); markDirty(); renderSeqs(); refreshAlignmentState(); };
  $('btnNone').onclick = () => { P.seqs.forEach((s) => (s.include = false)); markDirty(); renderSeqs(); refreshAlignmentState(); };
  $('btnDropOff').onclick = () => { P.seqs = P.seqs.filter((s) => s.include); markDirty(); renderSeqs(); refreshAlignmentState(); };
  $('btnClear').onclick = () => { if (P.seqs.length && confirm('Remove all sequences?')) { P.seqs = []; P.seqTypeSetByUser = false; markDirty(); renderSeqs(); refreshAlignmentState(); } };
  $('btnDedup').onclick = () => {
    const seen = new Set(); let removed = 0;
    P.seqs = P.seqs.filter((s) => { const k = s.seq.replace(/[-.]/g, '').toUpperCase(); if (seen.has(k)) { removed++; return false; } seen.add(k); return true; });
    toast(removed ? `Removed ${removed} duplicate sequence(s).` : 'No duplicates found.'); markDirty(); renderSeqs(); refreshAlignmentState();
  };
  $('btnPaste').onclick = () => {
    const n = addRecords(parseFasta($('pasteBox').value), 'pasted');
    if (n) { $('pasteBox').value = ''; toast(`Added ${n} sequence(s).`); } else toast('No sequences found. Use FASTA format (lines starting with ">").');
    refreshAlignmentState();
  };
  const addFiles = quick('reading the files', addFilesNow);
  async function addFilesNow(files) {
    let total = 0;
    for (const f of files) total += addRecords(parseFasta(await f.text()), 'file ' + f.name);
    toast(total ? `Added ${total} sequence(s) from ${files.length} file(s).` : 'No FASTA sequences found in the file(s).');
    refreshAlignmentState();
  }
  $('btnFiles').onclick = () => $('fileInput').click();
  $('fileInput').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  // FASTA files can be dropped anywhere on the page; the drop zone lights up while dragging
  let dragDepth = 0;
  const hasFiles = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { dragDepth++; document.body.classList.add('dragging'); } });
  window.addEventListener('dragleave', (e) => { if (hasFiles(e)) { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('dragging'); } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging');
    const files = [...e.dataTransfer.files]; if (!files.length) return;
    const kind = (f) => { const n = f.name.toLowerCase(); return /\.(phylosense|html?)$/.test(n) || n.endsWith('.treeproject.json') ? 'session' : /\.(nwk|newick|tree|tre|treefile|nex|nexus)$/.test(n) ? 'tree' : 'seq'; };
    const ses = files.filter((f) => kind(f) === 'session');
    if (ses.length) { for (const f of ses) await openSessionFile(f, null); return; }   // each session opens in its own tab
    for (const f of files.filter((x) => kind(x) === 'tree')) importTreeFile(f);
    const seqs = files.filter((x) => kind(x) === 'seq');
    if (seqs.length) { if ($('tab-seqs').hidden) showTab('seqs'); addFiles(seqs); }
  });
  $('exPbp').onclick = () => { addRecords(parseFasta(embedded('ex-pbp')), 'example'); toast('Added 34 class A penicillin-binding proteins.'); refreshAlignmentState(); };
  $('exDna').onclick = () => { addRecords(parseFasta(embedded('ex-dna')), 'example'); toast('Added 17 vertebrate DNA sequences.'); refreshAlignmentState(); };
  $('exPbp2').onclick = () => $('exPbp').click();
  $('exDna2').onclick = () => $('exDna').click();

  // ---- fetch from UniProt / NCBI ----
  const RE_UNIPROT = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})(-\d+)?$/;
  const RE_NCBI_PROT = /^((NP|XP|WP|YP|AP|ZP)_\d+|[A-Z]{3}\d{5,7})(\.\d+)?$/;
  function guessDb(id) { return RE_UNIPROT.test(id) ? 'uniprot' : RE_NCBI_PROT.test(id) ? 'protein' : 'nuccore'; }
  async function fetchText(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    return r.text();
  }
  $('btnFetch').onclick = quick('fetching sequences', async () => {
    const ids = [...new Set($('accBox').value.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
    if (!ids.length) { toast('Type one or more accession numbers.'); return; }
    const choice = $('accDb').value, groups = { uniprot: [], protein: [], nuccore: [] };
    for (const id of ids) groups[choice === 'auto' ? guessDb(id) : choice].push(id);
    const st = $('fetchStatus'); $('btnFetch').disabled = true;
    let got = 0; const missing = [];
    try {
      for (const db of Object.keys(groups)) {
        const list = groups[db];
        for (let i = 0; i < list.length; i += 100) {
          const batch = list.slice(i, i + 100);
          st.textContent = `Fetching ${batch.length} from ${db === 'uniprot' ? 'UniProt' : 'NCBI ' + (db === 'protein' ? 'Protein' : 'Nucleotide')}…`;
          const text = db === 'uniprot'
            ? await fetchText('https://rest.uniprot.org/uniprotkb/accessions?format=fasta&accessions=' + encodeURIComponent(batch.join(',')))
            : await fetchText(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=${db}&rettype=fasta&retmode=text&id=` + encodeURIComponent(batch.join(',')));
          const recs = parseFasta(text);
          const found = recs.map((r) => r.header).join(' ');
          for (const id of batch) if (!found.includes(id.replace(/\.\d+$/, ''))) missing.push(id);
          got += addRecords(recs, db === 'uniprot' ? 'UniProt' : 'NCBI');
          if (db !== 'uniprot') await sleep(400);               // NCBI allows ~3 requests per second
        }
      }
      st.textContent = `Fetched ${got} sequence(s).` + (missing.length ? ` Not found: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '…' : ''}` : '');
      if (got) $('accBox').value = missing.join('\n');
    } catch (e) {
      st.textContent = 'Could not fetch: ' + e.message + '. Check the internet connection and the accession numbers.';
    } finally { $('btnFetch').disabled = false; refreshAlignmentState(); }
  });

  // ---- search UniProt or NCBI and pick the hits to add ----
  let hits = [];                      // last search results: { acc, title, organism, taxid, len, db }
  let lastHitsInfo = null;            // how they were shown: { total, blast }
  document.querySelectorAll('#segFetch button').forEach((b) => (b.onclick = () => {
    document.querySelectorAll('#segFetch button').forEach((x) => x.classList.toggle('on', x === b));
    $('fetchAcc').hidden = b.dataset.v !== 'acc'; $('fetchSearch').hidden = b.dataset.v !== 'search'; $('fetchBlast').hidden = b.dataset.v !== 'blast';
    if (b.dataset.v === 'search') $('dbQuery').focus();
    if (b.dataset.v === 'blast') fillBlastQuery();
  }));
  const DB_TIPS = {
    sprot: 'UniProt understands <code>gene:mrcA</code>, <code>organism_name:Myxococcus</code>, <code>taxonomy_id:1224</code>, <code>length:[600 TO 900]</code>.',
    protein: 'NCBI understands <code>mrcA[gene]</code>, <code>Myxococcus[orgn]</code>, <code>refseq[filter]</code>, <code>600:900[slen]</code>.',
    nuccore: 'NCBI understands <code>16S ribosomal RNA[title]</code>, <code>Myxococcus[orgn]</code>, <code>1200:1600[slen]</code>. Leave out whole genomes.',
  };
  $('dbWhere').onchange = () => { $('dbTips').innerHTML = DB_TIPS[$('dbWhere').value] || DB_TIPS.sprot; };
  $('dbQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnSearch').click(); });
  const MAX_LEN = 100000;             // longer records (genomes) are not offered
  async function ncbiJSON(url) { const r = await fetchText(url); await sleep(380); return JSON.parse(r); }   // NCBI allows ~3 requests per second
  $('btnSearch').onclick = quick('the database search', async () => {
    const q = $('dbQuery').value.trim(), where = $('dbWhere').value, max = +$('dbMax').value;
    if (!q) { toast('Type what to search for.'); return; }
    const st = $('fetchStatus'); $('btnSearch').disabled = true; st.textContent = 'Searching…'; $('hitsPanel').hidden = true;
    try {
      let total = 0; hits = [];
      if (where === 'sprot' || where === 'uniprot') {
        const query = where === 'sprot' ? `(${q}) AND (reviewed:true)` : q;
        const r = await fetch('https://rest.uniprot.org/uniprotkb/search?format=tsv&fields=accession,protein_name,organism_name,organism_id,length&size=' + max + '&query=' + encodeURIComponent(query));
        if (!r.ok) throw new Error(r.status === 400 ? 'UniProt did not understand the search' : `${r.status} ${r.statusText}`);
        total = +(r.headers.get('x-total-results') || 0);
        const lines = (await r.text()).split('\n').slice(1).filter(Boolean);
        hits = lines.map((l) => { const c = l.split('\t'); return { acc: c[0], title: c[1].split(' [')[0].replace(/\s+\(.*$/, ''), organism: c[2], taxid: c[3], len: +c[4], db: 'uniprot' }; });
      } else {
        const es = await ncbiJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=${where}&retmode=json&retmax=${max}&term=` + encodeURIComponent(q));
        const ids = (es.esearchresult && es.esearchresult.idlist) || [];
        total = +((es.esearchresult && es.esearchresult.count) || 0);
        for (let i = 0; i < ids.length; i += 200) {
          const sm = await ncbiJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=${where}&retmode=json&id=` + ids.slice(i, i + 200).join(','));
          for (const uid of (sm.result && sm.result.uids) || []) {
            const d = sm.result[uid];
            hits.push({ acc: d.accessionversion || d.caption, title: String(d.title || '').replace(/\s*\[[^\]]+\]\s*$/, ''), organism: d.organism || '', taxid: d.taxid ? String(d.taxid) : '', len: +d.slen || 0, db: where });
          }
        }
      }
      showHits(total);
      st.textContent = hits.length ? '' : 'No matches. Try fewer or different words.';
    } catch (e) {
      st.textContent = 'Search failed: ' + e.message + '. Check the internet connection and the search words.';
    } finally { $('btnSearch').disabled = false; }
  });
  function showHits(total, blast) {
    lastHitsInfo = { total, blast };
    $('hitsPanel').hidden = !hits.length;
    $('hitsFilters').hidden = !blast; $('hfQueryWrap').hidden = !(blast && blast.pasted);
    if (!hits.length) return;
    $('hitsTitle').textContent = blast ? `${hits.length} BLAST hit${hits.length === 1 ? '' : 's'} for ${blast.name}` : `${hits.length} of ${total.toLocaleString()} match${total === 1 ? '' : 'es'}` + (total > hits.length ? ' (narrow the search to see others)' : '');
    $('hitsHead').innerHTML = '<tr><th></th><th>Accession</th><th>Protein or sequence</th><th>Organism</th><th class="num">Length</th>' + (blast ? '<th class="num" title="Identical residues in the best local alignment">Identity</th><th class="num" title="Part of your query covered by the alignments">Coverage</th><th class="num">E-value</th>' : '') + '</tr>';
    const fmtE = (e) => (!isFinite(e) ? '' : e === 0 ? '0' : e < 0.001 ? e.toExponential(0) : String(+e.toPrecision(2)));
    $('hitsBody').innerHTML = hits.map((h, i) => {
      const long = h.len > MAX_LEN;
      return `<tr class="${long ? 'long' : ''}"><td><input type="checkbox" data-h="${i}" ${long ? 'disabled title="Too long (a genome?)"' : 'checked'}></td><td>${esc(h.acc)}</td><td>${esc(h.title)}</td><td class="org">${esc(h.organism)}</td><td class="num">${h.len.toLocaleString()}</td>` +
        (blast ? `<td class="num">${h.ident.toFixed(0)}%</td><td class="num">${h.cover.toFixed(0)}%</td><td class="num">${fmtE(h.evalue)}</td>` : '') + '</tr>';
    }).join('');
    if (blast) applyHitFilters(); else updateHitsButton();
  }
  function applyHitFilters() {             // tick the BLAST hits that pass identity, coverage and one-per-species
    const minI = +$('hfIdent').value || 0, minC = +$('hfCover').value || 0, one = $('hfOnePer').checked, seen = new Set();
    for (const c of $('hitsBody').querySelectorAll('input[data-h]')) {
      const h = hits[+c.dataset.h]; let ok = !c.disabled && h.ident >= minI && h.cover >= minC;
      const sp = String(h.organism).split(/\s+/).slice(0, 2).join(' ');
      if (ok && one) { if (seen.has(sp)) ok = false; else seen.add(sp); }
      c.checked = ok;
    }
    updateHitsButton();
  }
  $('hfApply').onclick = applyHitFilters;
  function updateHitsButton() { const n = $('hitsBody').querySelectorAll('input:checked').length; $('hitsAdd').textContent = `Add ${n} selected`; $('hitsAdd').disabled = !n; }
  $('hitsBody').addEventListener('change', updateHitsButton);
  $('hitsAll').onclick = () => { $('hitsBody').querySelectorAll('input:not(:disabled)').forEach((c) => (c.checked = true)); updateHitsButton(); };
  $('hitsNone').onclick = () => { $('hitsBody').querySelectorAll('input').forEach((c) => (c.checked = false)); updateHitsButton(); };
  $('hitsClose').onclick = () => { $('hitsPanel').hidden = true; };
  $('hitsAdd').onclick = quick('downloading the sequences', async () => {
    const chosen = [...$('hitsBody').querySelectorAll('input:checked')].map((c) => hits[+c.dataset.h]);
    if (!chosen.length) return;
    const st = $('fetchStatus'); $('hitsAdd').disabled = true;
    const have = new Set(P.seqs.map((x) => x.acc).filter(Boolean));
    const todo = chosen.filter((h) => !have.has(h.acc)), skipped = chosen.length - todo.length;
    let got = 0;
    try {
      for (let i = 0; i < todo.length; i += 100) {
        const batch = todo.slice(i, i + 100), db = batch[0].db;
        st.textContent = `Downloading ${Math.min(i + 100, todo.length)} of ${todo.length}…`;
        const text = db === 'uniprot'
          ? await fetchText('https://rest.uniprot.org/uniprotkb/accessions?format=fasta&accessions=' + encodeURIComponent(batch.map((h) => h.acc).join(',')))
          : db === 'uniref'
            ? await fetchText('https://rest.uniprot.org/uniref/stream?format=fasta&query=' + encodeURIComponent(batch.map((h) => 'id:' + h.acc).join(' OR ')))
            : await fetchText(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=${db}&rettype=fasta&retmode=text&id=` + encodeURIComponent(batch.map((h) => h.acc).join(',')));
        const recs = parseFasta(text);
        for (const r of recs) { const h = batch.find((x) => r.header.includes(x.acc) || r.header.includes(x.acc.replace(/\.\d+$/, ''))); if (h && h.taxid) r.taxid = h.taxid; }
        got += addRecords(recs, db === 'uniprot' || db === 'uniref' ? 'UniProt' : 'NCBI');
        if (db !== 'uniprot') await sleep(400);
      }
      if (blastQueryToAdd && !$('hitsFilters').hidden && !$('hfQueryWrap').hidden && $('hfQuery').checked) { got += addRecords([{ header: blastQueryToAdd.name, seq: blastQueryToAdd.seq }], 'BLAST query'); blastQueryToAdd = null; }
      st.textContent = `Added ${got} sequence(s).` + (skipped ? ` ${skipped} already in the project.` : '');
      if (got) $('hitsPanel').hidden = true;
    } catch (e) {
      st.textContent = 'Could not download: ' + e.message + '.';
    } finally { $('hitsAdd').disabled = false; refreshAlignmentState(); }
  });

  // ---- BLAST one protein at EMBL-EBI (NCBI BLAST+ through EBI's Job Dispatcher REST service) ----
  const EBI_BLAST = 'https://www.ebi.ac.uk/Tools/services/rest/ncbiblast';
  let blastQueryToAdd = null;
  const EMAIL_KEY = APP.name + '-email';
  function fillBlastQuery() {
    const prot = P.seqs.filter((x) => x.include);
    const cur = $('blastQuery').value;
    $('blastQuery').innerHTML = '<option value="">Paste a protein sequence below</option>' + prot.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
    if (prot.some((x) => x.id === cur)) $('blastQuery').value = cur;
    $('blastSeq').hidden = !!$('blastQuery').value;
    if (!$('blastEmail').value) $('blastEmail').value = store.get(EMAIL_KEY, '');
  }
  $('blastQuery').onchange = () => { $('blastSeq').hidden = !!$('blastQuery').value; };
  function blastQuerySeq() {
    const id = $('blastQuery').value;
    if (id) {
      const x = P.seqs.find((q) => q.id === id); if (!x) return null;
      let seq = x.seq.replace(/[-.\s]/g, '').toUpperCase();
      if (P.seqType !== 'protein') { if (P.seqType !== 'coding') return { error: 'BLAST here searches proteins: choose a protein or protein-coding sequence.' }; seq = translate(seq).prot; }
      return { name: x.name, seq: seq.replace(/\*+$/, ''), pasted: false };
    }
    const raw = $('blastSeq').value.trim(); if (!raw) return null;
    const recs = parseFasta(raw); if (!recs.length) return null;
    const seq = recs[0].seq.toUpperCase().replace(/[^A-Z*]/g, '').replace(/\*+$/, '');
    if (/^[ACGTUN]+$/.test(seq) && seq.length > 30) return { error: 'This looks like DNA. Paste the protein sequence, or translate it first.' };
    return { name: recs[0].header && recs[0].header !== 'sequence' ? recs[0].header : 'Query', seq, pasted: true };
  }
  // hits from EBI's sequence similarity search JSON
  function blastHits(j, db, qlen0) {
    const qlen = +j.query_len || qlen0 || 0;
    return (j.hits || []).map((h) => {
      const hs = h.hit_hsps || [], best = hs[0] || {};
      const iv = hs.map((x) => [Math.min(+x.hsp_query_from, +x.hsp_query_to), Math.max(+x.hsp_query_from, +x.hsp_query_to)]).filter((x) => x.every(isFinite)).sort((a, b) => a[0] - b[0]);
      let cov = 0, cur = null;
      for (const [a, b] of iv) { if (!cur || a > cur[1] + 1) { if (cur) cov += cur[1] - cur[0] + 1; cur = [a, b]; } else cur[1] = Math.max(cur[1], b); }
      if (cur) cov += cur[1] - cur[0] + 1;
      const es = hs.map((x) => +x.hsp_expect).filter((x) => !isNaN(x));
      const ur = /^uniref/.test(db) && `${h.hit_id || ''} ${h.hit_acc || ''} ${h.hit_def || ''}`.match(/UniRef(?:50|90|100)_[A-Za-z0-9-]+/);
      return { acc: ur ? ur[0] : String(h.hit_acc || h.hit_id || '').replace(/^[A-Za-z]+:/, ''), title: String(h.hit_uni_de || h.hit_desc || '').replace(/\s+(OS|n|Tax)=.*$/, ''),
        organism: String(h.hit_uni_os || h.hit_os || ''), taxid: h.hit_uni_ox ? String(h.hit_uni_ox) : '', len: +h.hit_len || 0,
        ident: +best.hsp_identity || 0, cover: qlen ? Math.min(100, 100 * cov / qlen) : 0, evalue: es.length ? Math.min(...es) : NaN, db: ur ? 'uniref' : 'uniprot' };
    }).filter((h) => h.acc);
  }
  $('btnBlast').onclick = async () => {
    const q = blastQuerySeq();
    if (!q) { toast('Paste a protein sequence or choose one of your sequences.'); return; }
    if (q.error) { toast(q.error, 5000); return; }
    if (q.seq.length < 10) { toast('The query is too short for BLAST.'); return; }
    const email = $('blastEmail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('EBI asks for an e-mail address to run BLAST (they use it only if there is a problem with your job).', 5000); $('blastEmail').focus(); return; }
    store.set(EMAIL_KEY, email);
    const S = cur, proj = P;
    if (S.blast) return;
    const db = $('blastDb').value, job = { stop: false, t0: performance.now(), text: '', id: '' }, st = { set textContent(v) { job.text = v; ui.text(S, 'fetchStatus', v); } };
    const body = new URLSearchParams({ email, program: 'blastp', stype: 'protein', sequence: q.seq, database: db, exp: $('blastExp').value, scores: $('blastMax').value, alignments: $('blastMax').value, title: APP.name });
    const tax = $('blastTax').value.trim().replace(/\s+/g, '');
    if (tax) { if (!/^\d+(,\d+)*$/.test(tax)) { toast('The taxon filter needs NCBI taxon ID numbers, for example 2 for Bacteria.'); return; } body.set('taxids', tax); }
    S.blast = job; jobButtons(); renderSessionTabs(); $('hitsPanel').hidden = true;
    const t0 = performance.now(), tick = () => fmtTime((performance.now() - t0) / 1000);
    try {
      st.textContent = 'Sending the query to EMBL-EBI…';
      const r = await fetch(EBI_BLAST + '/run', { method: 'POST', body });
      const id = (await r.text()).trim();
      if (!r.ok) throw new Error((id.match(/<description>([\s\S]*?)<\/description>/) || [, id.slice(0, 200)])[1].trim());
      job.id = id;
      let status = 'QUEUED';
      while (!job.stop) {
        st.textContent = `BLAST ${status === 'QUEUED' ? 'is waiting in the queue' : 'is running'} at EMBL-EBI · ${tick()} (job ${id})`;
        await sleep(5000);
        if (job.stop) break;
        const sr = await fetch(EBI_BLAST + '/status/' + encodeURIComponent(id));
        status = (await sr.text()).trim();
        if (status === 'FINISHED') break;
        if (!/^(RUNNING|QUEUED|PENDING)$/.test(status)) throw new Error('EBI reports the job as ' + status.toLowerCase());
        if (performance.now() - t0 > 30 * 60000) throw new Error('no result after 30 minutes; try again later');
      }
      if (job.stop) { st.textContent = 'BLAST stopped.'; return; }
      st.textContent = 'Reading the BLAST results…';
      const rr = await fetch(EBI_BLAST + '/result/' + encodeURIComponent(id) + '/json');
      if (!rr.ok) throw new Error('could not read the results (' + rr.status + ')');
      const found = blastHits(await rr.json(), db, q.seq.length), add = q.pasted ? { name: q.name, seq: q.seq } : null, info = { name: q.name, pasted: q.pasted };
      if (S === cur) { hits = found; blastQueryToAdd = add; showHits(found.length, info); }
      else S.hitsState = { hits: found, add, info: { total: found.length, blast: info }, open: found.length > 0 };
      st.textContent = found.length ? `BLAST finished in ${tick()}. Hits above the identity and coverage limits are ticked.` : 'BLAST found no hits under this E-value cut-off.';
      jobFinished(S, `BLAST finished for “${proj.name}”: ${found.length} hits.`);
    } catch (e) {
      st.textContent = 'BLAST did not work: ' + e.message + '.';
      jobFinished(S);
    } finally { if (S.blast === job) S.blast = null; if (S === cur) jobButtons(); renderSessionTabs(); }
  };
  $('btnBlastStop').onclick = () => { if (cur.blast) cur.blast.stop = true; };

  // ---- taxonomy: the lineage of every sequence, from UniProt (accessions) or NCBI Taxonomy ----
  const RANKS = ['domain', 'phylum', 'class', 'order', 'family', 'genus', 'species'];
  const RANK_TITLE = { domain: 'Domain', phylum: 'Phylum', class: 'Class', order: 'Order', family: 'Family', genus: 'Genus', species: 'Species' };
  const TAX_COLS = ['Organism', ...RANKS.map((r) => RANK_TITLE[r])];
  const RE_NCBI_NUC = /^(N[CGTWZ]_[A-Z]{0,4}\d{6,9}|[A-Z]{1,2}\d{5,8}|[A-Z]{4}\d{8,10})(\.\d+)?$/;
  const rankKey = (r) => (r === 'superkingdom' ? 'domain' : r);
  // where to look up one sequence: its taxon id, a UniProt or NCBI accession, or an organism name
  function taxSource(s) {
    if (s.taxid) return { taxid: String(s.taxid) };
    const text = s.name + ' ' + (s.desc || '');
    const ox = text.match(/\bOX=(\d+)/); if (ox) return { taxid: ox[1] };
    const words = [s.acc, ...text.split(/[\s|,;:()[\]]+/)].filter(Boolean);
    for (const w of words) if (RE_NCBI_PROT.test(w)) return { ncbi: w, db: 'protein' };
    for (const w of words) for (const part of w.split('_')) if (RE_UNIPROT.test(part)) return { uniprot: part.replace(/-\d+$/, '') };
    for (const w of words) if (RE_NCBI_NUC.test(w) && /\d{5}/.test(w)) return { ncbi: w, db: 'nuccore' };
    const org = (s.desc || '').match(/\[([^\]]+)\]\s*$/) || (s.desc || '').match(/OS=(.+?)(?= OX=| GN=| PE=| SV=|$)/);
    if (org) return { organism: org[1].trim() };
    const gs = String(s.name).replace(/_/g, ' ').match(/^([A-Z][a-z]+ [a-z][a-z.-]+)/);      // tip names such as Escherichia_coli_K12
    if (gs && !/^(Untitled|Query|Sequence)/.test(gs[1])) return { organism: gs[1] };
    return null;
  }
  function parseUniprotLineage(str) {
    const out = {};
    for (const part of String(str || '').split(/,\s*/)) {
      const m = part.match(/^(.*\S)\s+\(([^()]+)\)$/);
      if (m && RANKS.includes(rankKey(m[2].trim()))) out[rankKey(m[2].trim())] = m[1].trim();
    }
    return out;
  }
  async function ncbiTaxa(ids, onStep) {       // taxon id -> { organism, ranks }
    const out = new Map(), list = [...new Set(ids)];
    for (let i = 0; i < list.length; i += 100) {
      if (onStep) onStep(`NCBI Taxonomy ${Math.min(i + 100, list.length)} of ${list.length}…`);
      const xml = await fetchText('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=taxonomy&retmode=xml&id=' + list.slice(i, i + 100).join(','));
      await sleep(380);
      const doc = new DOMParser().parseFromString(xml, 'text/xml');
      for (const t of doc.querySelectorAll('TaxaSet > Taxon')) {
        const kid = (sel) => { const e = [...t.children].find((c) => c.tagName === sel); return e ? e.textContent.trim() : ''; };
        const ranks = {};
        const lin = [...t.children].find((c) => c.tagName === 'LineageEx');
        if (lin) for (const x of lin.children) { const r = rankKey((x.querySelector('Rank') || {}).textContent || ''); if (RANKS.includes(r)) ranks[r] = (x.querySelector('ScientificName') || {}).textContent || ''; }
        const own = rankKey(kid('Rank')); if (RANKS.includes(own)) ranks[own] = kid('ScientificName');
        const rec = { organism: kid('ScientificName'), ranks };
        out.set(kid('TaxId'), rec);
        const akas = [...t.children].find((c) => c.tagName === 'AkaTaxIds');   // merged ids still map to this taxon
        if (akas) for (const a of akas.children) out.set(a.textContent.trim(), rec);
      }
    }
    return out;
  }
  async function getTaxonomy() {
    const seqs = taxItems(); if (!seqs.length) { toast('Add sequences or open a tree first.'); return; }
    const btns = [$('seqTax'), $('vTax')]; btns.forEach((b) => (b.disabled = true));
    const say = (m) => { toast(m, 60000); };
    const found = new Map();                     // seq id -> { organism, ranks }
    try {
      const src = new Map(seqs.map((s) => [s.id, taxSource(s)]));
      // 1) UniProt accessions: the lineage comes with the entry
      const up = [...new Set([...src.values()].filter((x) => x && x.uniprot).map((x) => x.uniprot))], upMap = new Map();
      const upBatch = async (list) => {
        const r = await fetch('https://rest.uniprot.org/uniprotkb/accessions?format=tsv&fields=accession,organism_name,organism_id,lineage&accessions=' + encodeURIComponent(list.join(',')));
        if (!r.ok) { if (list.length > 1) for (const a of list) await upBatch([a]); return; }     // one bad accession: try them one by one
        for (const l of (await r.text()).split('\n').slice(1).filter(Boolean)) {
          const c = l.split('\t');
          upMap.set(c[0], { organism: c[1].replace(/\s*\(.*$/, ''), ranks: parseUniprotLineage(c[3]), taxid: c[2] });
        }
      };
      for (let i = 0; i < up.length; i += 100) { say(`UniProt ${Math.min(i + 100, up.length)} of ${up.length}…`); await upBatch(up.slice(i, i + 100)); }
      // 2) NCBI accessions -> taxon ids
      const acc = { protein: new Map(), nuccore: new Map() };
      for (const x of src.values()) if (x && x.ncbi) acc[x.db].set(x.ncbi, null);
      for (const db of ['protein', 'nuccore']) {
        const list = [...acc[db].keys()];
        for (let i = 0; i < list.length; i += 150) {
          say(`NCBI ${db === 'protein' ? 'Protein' : 'Nucleotide'} ${Math.min(i + 150, list.length)} of ${list.length}…`);
          const sm = await ncbiJSON(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=${db}&retmode=json&id=` + encodeURIComponent(list.slice(i, i + 150).join(',')));
          for (const uid of (sm.result && sm.result.uids) || []) {
            const d = sm.result[uid], keys = [d.accessionversion, d.caption].filter(Boolean);
            for (const a of list) if (keys.some((k) => k === a || k === a.replace(/\.\d+$/, '') || a === k.replace(/\.\d+$/, ''))) acc[db].set(a, String(d.taxid));
          }
        }
      }
      // 3) organism names -> taxon ids
      const names = new Map();
      for (const x of src.values()) if (x && x.organism) names.set(x.organism, null);
      let k = 0;
      for (const nm of names.keys()) {
        say(`Looking up organism names ${++k} of ${names.size}…`);
        for (const term of [nm, nm.split(/\s+/).slice(0, 2).join(' ')]) {
          const es = await ncbiJSON('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=taxonomy&retmode=json&term=' + encodeURIComponent(`"${term}"[Scientific Name]`));
          const id = es.esearchresult && es.esearchresult.idlist && es.esearchresult.idlist[0];
          if (id) { names.set(nm, id); break; }
        }
      }
      // 4) taxon ids -> lineage
      const taxidOf = (x) => (!x ? null : x.taxid ? x.taxid : x.ncbi ? acc[x.db].get(x.ncbi) : x.organism ? names.get(x.organism) : null);
      const needIds = [...src.values()].map(taxidOf).filter(Boolean);
      const taxa = needIds.length ? await ncbiTaxa(needIds, say) : new Map();
      for (const s of seqs) {
        const x = src.get(s.id); if (!x) continue;
        let rec = null;
        if (x.uniprot && upMap.has(x.uniprot)) { rec = upMap.get(x.uniprot); if (rec.taxid) s.taxid = rec.taxid; }
        else { const id = taxidOf(x); if (id && taxa.has(id)) { rec = taxa.get(id); s.taxid = id; } }
        if (rec) found.set(s.id, rec);
      }
      if (!found.size) { toast('No taxonomy found. Sequences need a UniProt or NCBI accession, a taxon id (OX=) or an organism name in [brackets] in their description.', 7000); return; }
      mergeTaxonomy(found);
      const miss = seqs.length - found.size;
      toast(`Found the taxonomy of ${found.size} of ${seqs.length} sequences. Colouring by ${P.meta.headers[P.meta.col]}.` + (miss ? ` ${miss} could not be matched.` : ''), 6000);
    } catch (e) {
      toast('Taxonomy look-up failed: ' + e.message + '. Check the internet connection.', 6000);
    } finally { btns.forEach((b) => (b.disabled = false)); }
  }
  // sequences, plus the tip names of imported trees that are not sequences in this session
  function taxItems() {
    const out = [...P.seqs], names = new Set(P.seqs.map((x) => x.name)), ids = new Set(P.seqs.map((x) => x.id));
    for (const r of P.runs) if (r.imported) for (const l of TreeKit.leaves(r.tree)) if (!ids.has(l.name) && !names.has(l.name)) { names.add(l.name); out.push({ id: 'tip:' + l.name, name: l.name, desc: '' }); }
    return out;
  }
  // add (or refresh) the taxonomy columns of the groups table, keeping the user's own columns
  function mergeTaxonomy(found) {
    const old = P.meta, keep = old ? old.headers.map((h, i) => i).filter((i) => i > 0 && !TAX_COLS.includes(old.headers[i])) : [];
    const oldTax = old ? TAX_COLS.map((h) => old.headers.indexOf(h)) : TAX_COLS.map(() => -1);
    const oldRows = old ? old.rows.filter((r) => r[0]) : [];
    const rows = taxItems().map((s) => {
      const row = old ? matchRow(oldRows, s.name, [s.name, s.desc || '', s.id].join(' ').toLowerCase()) : null;
      const t = found.get(s.id);
      const tax = t ? [t.organism || t.ranks.species || '', ...RANKS.map((r) => t.ranks[r] || '')] : oldTax.map((i) => (row && i > 0 ? row[i] || '' : ''));
      return [s.name, ...keep.map((i) => (row ? row[i] || '' : '')), ...tax];
    });
    const headers = ['Sequence', ...keep.map((i) => old.headers[i]), ...TAX_COLS];
    // colour by the most detailed rank that still has 2 to 8 groups (otherwise phylum)
    const inc = new Set([...included().map((s) => s.name), ...taxItems().filter((x) => String(x.id).startsWith('tip:')).map((x) => x.name)]);
    let col = headers.indexOf('Phylum');
    for (const r of ['Genus', 'Family', 'Order', 'Class', 'Phylum']) {
      const i = headers.indexOf(r), n = new Set(rows.filter((x) => inc.has(x[0]) && x[i]).map((x) => x[i])).size;
      if (n >= 2 && n <= 8) { col = i; break; }
    }
    P.meta = { headers, rows, col };
    metaCache.key = null;
    markDirty(); fillMetaControls(); renderSeqs(); renderColumnsPanel(); renderTree({ keepScroll: true });
    if (P.alignment && !$('tab-aln').hidden) drawDetail();
  }
  $('seqTax').onclick = $('vTax').onclick = quick('getting the taxonomy', getTaxonomy);

  // ---- protein domains: Pfam matches for each exact sequence, found in UniParc by the sequence's CRC64 checksum ----
  const CRC64_TABLE = (() => {
    const t = [], POLY = 0xD800000000000000n;
    for (let i = 0n; i < 256n; i++) { let p = i; for (let j = 0; j < 8; j++) p = (p & 1n) ? (p >> 1n) ^ POLY : p >> 1n; t.push(p); }
    return t;
  })();
  function crc64(str) {                       // the checksum UniProt uses for sequences (CRC-64-ISO)
    let c = 0n;
    for (let i = 0; i < str.length; i++) c = CRC64_TABLE[Number((c ^ BigInt(str.charCodeAt(i))) & 0xFFn)] ^ (c >> 8n);
    return c.toString(16).toUpperCase().padStart(16, '0');
  }
  const proteinOf = (s) => { let q = s.seq.replace(/[-.\s]/g, '').toUpperCase(); if (P.seqType === 'coding') q = translate(q).prot; return q.replace(/\*+$/, ''); };
  async function getDomains() {
    if (P.seqType === 'dna') { toast('Protein domains need protein or protein-coding sequences (choose the sequence type on the Sequences page).', 6000); return; }
    const items = P.seqs.map((s) => ({ s, q: proteinOf(s) })).filter((x) => x.q.length >= 20);
    if (!items.length) { toast('Add protein sequences first.'); return; }
    const bySum = new Map();
    for (const x of items) { x.sum = crc64(x.q); if (!bySum.has(x.sum)) bySum.set(x.sum, []); bySum.get(x.sum).push(x); }
    const sums = [...bySum.keys()], found = {}, btn = $('vDomains');
    btn.disabled = true;
    try {
      for (let i = 0; i < sums.length; i += 80) {
        toast(`Looking up protein domains (${Math.min(i + 80, sums.length)} of ${sums.length})…`, 60000);
        const q = sums.slice(i, i + 80).map((c) => 'checksum:' + c).join(' OR ');
        const r = await fetch('https://rest.uniprot.org/uniparc/search?format=json&size=500&fields=upi,checksum,length,Pfam&query=' + encodeURIComponent(q));
        if (!r.ok) throw new Error(`UniProt answered ${r.status}`);
        for (const e of (await r.json()).results || []) {
          const seq = e.sequence || {}, list = bySum.get(seq.crc64); if (!list) continue;
          const doms = (e.sequenceFeatures || []).filter((f) => f.database === 'Pfam').flatMap((f) => (f.locations || []).map((l) => ({ id: f.databaseId, name: (f.interproGroup && f.interproGroup.name) || f.databaseId, start: +l.start, end: +l.end }))).sort((a, b) => a.start - b.start);
          for (const x of list) if (x.q.length === +seq.length) found[x.s.id] = { len: x.q.length, upi: e.uniParcId, doms };
        }
      }
      P.domains = { date: new Date().toISOString(), bySeq: found };
      const v = V(); v.columns = v.columns || [];
      if (!v.columns.some((c) => c.key === 'dom')) v.columns.push({ key: 'dom', type: 'domains' });
      markDirty(); renderColumnsPanel(); renderTree({ keepScroll: true });
      const n = Object.keys(found).length;
      toast(`Found ${n} of ${items.length} sequences in UniParc` + (n < items.length ? '; the others are not identical to a public sequence' : '') + (V().layout !== 'rect' ? '. Domains are drawn in the rectangular layout.' : '.'), 7000);
    } catch (e) { toast('Domain look-up failed: ' + e.message + '. Check the internet connection.', 6000); }
    finally { btn.disabled = false; }
  }
  $('vDomains').onclick = quick('the protein-domain look-up', getDomains);
  function domainColumn() {
    if (!P.domains) return null;
    const by = P.domains.bySeq || {}, count = new Map(), names = new Map();
    for (const d of Object.values(by)) for (const m of new Map(d.doms.map((x) => [x.id, x])).values()) { count.set(m.id, (count.get(m.id) || 0) + 1); names.set(m.id, m.name); }
    const order = [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
    const cs = groupColors(order.length), color = new Map(order.map((id, i) => [id, cs[i] || OTHER]));
    const legend = order.slice(0, cs.length).map((id) => ({ label: names.get(id) && names.get(id) !== id ? `${names.get(id)} (${id})` : id, color: color.get(id) }));
    if (order.length > cs.length) legend.push({ label: `other domains (${order.length - cs.length})`, color: OTHER });
    const maxLen = Math.max(1, ...Object.values(by).map((d) => d.len));
    return { type: 'domains', title: 'Protein domains (Pfam)', width: Math.round(V().font * 22), maxLen, dom: (leaf) => by[leaf.name] || null, color: (id) => color.get(id) || OTHER, legend };
  }

  // ===================== 5. alignment =====================
  const inputSignature = () => hashString(P.seqType + '|' + included().map((s) => s.id + '=' + s.seq).join('|'));

  function looksAligned() {
    const inc = included();
    if (inc.length < 2) return false;
    const L = inc[0].seq.length;
    return inc.every((s) => s.seq.length === L) && inc.some((s) => /[-.]/.test(s.seq));
  }
  function refreshAlignmentState() {
    const a = P.alignment;
    $('alnStale').hidden = !a || a.sig === inputSignature();
    $('alnNote').textContent = P.seqType === 'coding'
      ? 'Codon-aware: the DNA is translated, the proteins are aligned with MAFFT, and the codons are put back in place (stop codons at the end are removed).'
      : '';
    $('btnUseAsIs').hidden = !looksAligned();
    updateTabs();
  }

  let alnTimer = null;
  function alnBusy(S, on, t0) {                  // S: the session that is being aligned
    clearInterval(alnTimer);
    alnOwner = on ? S : null; if (on) alnT0 = t0; jobButtons(); renderSessionTabs();
    if (on) { const tick = () => ui.html(S, 'alnStatus', pill('', 'Aligning… ' + fmtTime((performance.now() - t0) / 1000))); tick(); alnTimer = setInterval(tick, 300); }
    else ui.text(S, 'alnProgress', '');
  }
  const STEP_NAMES = { countlen: 'Checking the input', tbfast: 'Pairwise alignments and progressive alignment', disttbfast: 'Guide tree and progressive alignment',
    dndpre: 'Preparing refinement', dvtditr: 'Iterative refinement', f2cl: 'Writing the alignment' };

  $('btnAlign').onclick = async () => {
    if (alnOwner) { toast(`MAFFT is busy aligning “${projOf(alnOwner).name}”.`); return; }
    const inc = included();
    if (inc.length < 2) { toast('Select at least 2 sequences.'); return; }
    const S = cur, proj = P, sig = inputSignature(), seqType = isDNA() ? 'dna' : 'protein';
    const coding = P.seqType === 'coding';
    const strategy = $('alnMethod').value;
    // sequences go to MAFFT under short ids (s1, s2 …) so names never cause problems
    let input = '', cds = null;
    if (coding) {
      cds = new Map();
      for (const s of inc) {
        let d = s.seq.replace(/[-.]/g, '').toUpperCase().replace(/U/g, 'T');
        d = d.slice(0, d.length - (d.length % 3));
        let prot = translate(d).prot;
        if (prot.endsWith('*')) { prot = prot.slice(0, -1); d = d.slice(0, -3); }   // remove the final stop codon
        cds.set(s.id, d);
        input += '>' + s.id + '\n' + prot.replace(/\*/g, 'X') + '\n';
      }
    } else for (const s of inc) input += '>' + s.id + '\n' + s.seq.replace(/[-.]/g, '') + '\n';
    const t0 = performance.now();
    $('alnLog').textContent = '';
    S.running.aln = 'Aligning…';
    alnBusy(S, true, t0); updateTabs();
    let stepName = '';
    try {
      const r = await engines.mafft.run({ fasta: input, strategy }, {
        onLog: (t) => ui.log(S, 'alnLog', t),
        onStep: (p) => { stepName = STEP_NAMES[p] || p; ui.text(S, 'alnProgress', stepName); S.running.aln = 'Aligning · ' + stepName.toLowerCase(); if (S === cur) updateTabs(); },
        onProgress: (t) => ui.text(S, 'alnProgress', stepName + ' · ' + t),
      });
      const out = new Map(parseFasta(r.alignment).map((x) => [x.header.split(/\s/)[0], x.seq]));
      let rows = inc.map((s) => out.get(s.id));
      if (rows.some((x) => x == null)) throw new Error('MAFFT output is missing sequences.');
      if (coding) rows = inc.map((s, i) => backTranslate(rows[i], cds.get(s.id)));
      proj.alignment = { ids: inc.map((s) => s.id), rows, method: r.strategy + (coding ? ' (codon-aware)' : ''), strategy, codon: coding,
        seqType, sig, ms: r.ms, date: new Date().toISOString(), program: 'MAFFT ' + VERSIONS.mafft };
      S.running.aln = null; alnBusy(S, false);
      ui.html(S, 'alnStatus', pill('good', `Aligned in ${fmtTime(r.ms / 1000)} (${r.strategy})`));
      if (S === cur) { markDirty(); viewer.motif = null; renderAlignment(); refreshAlignmentState(); }
      else { sessionChanged(S); jobFinished(S, `The alignment of “${proj.name}” is ready.`); }
    } catch (e) {
      S.running.aln = null; alnBusy(S, false); if (S === cur) updateTabs();
      ui.html(S, 'alnStatus', e.message === 'stopped' ? pill('warn', 'Stopped') : pill('bad', e.message));
      jobFinished(S);
    }
  };
  $('btnAlignStop').onclick = () => { if (alnOwner === cur) engines.mafft.stop(); };
  $('btnUseAsIs').onclick = () => {
    const inc = included();
    P.alignment = { ids: inc.map((s) => s.id), rows: inc.map((s) => s.seq.replace(/\./g, '-')), method: 'Provided by you (not realigned)', strategy: 'none', codon: false,
      seqType: isDNA() ? 'dna' : 'protein', sig: inputSignature(), ms: 0, date: new Date().toISOString(), program: 'none' };
    markDirty(); $('alnStatus').innerHTML = pill('good', 'Using your alignment'); renderAlignment(); refreshAlignmentState();
  };
  function backTranslate(alignedProt, dna) {
    let out = '', k = 0;
    for (const c of alignedProt) {
      if (c === '-') out += '---';
      else { out += dna.slice(k, k + 3); k += 3; }
    }
    if (k !== dna.length) throw new Error('Codon-aware alignment failed: protein and DNA lengths do not match.');
    return out;
  }
  function appendLog(pre, t) {
    const atBottom = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30;
    pre.textContent += t + '\n';
    if (pre.textContent.length > 400000) pre.textContent = pre.textContent.slice(-300000);
    if (atBottom) pre.scrollTop = pre.scrollHeight;
  }

  // ---- trimming ----
  let keptCache = null;
  function keptColumns() {
    const a = P.alignment; if (!a) return [];
    const key = a.date + '|' + P.trim.on + '|' + P.trim.pct + '|' + (a.codon ? 'c' : '');
    if (keptCache && keptCache.key === key) return keptCache.cols;
    const n = a.rows.length, L = a.rows[0].length, max = Math.min(100, Math.max(1, +P.trim.pct || 50)) / 100;
    let cols = [];
    if (!P.trim.on) cols = Array.from({ length: L }, (_, i) => i);
    else if (a.codon) {                                  // keep or remove whole codons
      for (let c = 0; c + 3 <= L; c += 3) {
        let g = 0; for (const r of a.rows) if (r[c] === '-') g++;
        if (g / n <= max) cols.push(c, c + 1, c + 2);
      }
    } else for (let i = 0; i < L; i++) { let g = 0; for (const r of a.rows) if (r[i] === '-' || r[i] === '.') g++; if (g / n <= max) cols.push(i); }
    keptCache = { key, cols };
    return cols;
  }
  function treeInputRows() {           // trimmed rows with characters the tree programs accept
    const a = P.alignment, cols = keptColumns();
    const ok = a.seqType === 'dna' ? 'ACGTURYKMSWBDHVN-' : 'ACDEFGHIKLMNPQRSTVWYBZJX-';
    const bad = a.seqType === 'dna' ? 'N' : 'X';
    return a.rows.map((r) => { let s = ''; for (const i of cols) { const c = r[i].toUpperCase(); s += c === '.' ? '-' : ok.includes(c) ? c : bad; } return s; });
  }
  $('trimOn').onchange = () => { P.trim.on = $('trimOn').checked; markDirty(); renderAlignment(); };
  $('trimPct').onchange = () => { P.trim.pct = +$('trimPct').value || 50; markDirty(); renderAlignment(); };

  // ---- alignment viewer (overview + scrollable detail drawn on canvases) ----
  const NAME_W = 210, ROW_H = 16, RULER_H = 18, LOGO_H = 46, MOTIF_COLOR = '#E69F00';
  const logoOn = () => $('alnLogo').checked && +$('alnZoom').value >= 5;
  const headH = () => RULER_H + (logoOn() ? LOGO_H : 16);
  function nameOf(id) { const s = P.seqs.find((x) => x.id === id); return s ? s.name : id; }
  const viewer = { keep: null, stats: null, statsKey: '', ref: null, motif: null };
  function alnStats() {
    const a = P.alignment;
    if (viewer.statsKey !== a.date + a.rows.length) { viewer.stats = AlnKit.columnStats(a.rows); viewer.statsKey = a.date + a.rows.length; }
    return viewer.stats;
  }
  function canvasColors() {
    return { bg: hex6(cssVar('--card')), ink: hex6(cssVar('--ink')), muted: hex6(cssVar('--muted')), line: hex6(cssVar('--line')), soft: hex6(cssVar('--soft')),
      head: hex6(cssVar('--thead')), accent: hex6(cssVar('--accent')), off: hex6(cssVar('--off')) };
  }
  const SCHEME_LEGEND = {
    identity: () => [['80% or more identical', 0.85], ['60 to 79%', 0.5], ['40 to 59%', 0.22]].map(([l, al]) => `<span><i style="background:${cssVar('--accent')};opacity:${al}"></i>${l}</span>`).join(''),
    chemistry: (dna) => (dna ? Object.entries({ A: AlnKit.NUC.A, C: AlnKit.NUC.C, G: AlnKit.NUC.G, 'T/U': AlnKit.NUC.T }).map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`)
      : AlnKit.CATS.map((c) => `<span><i style="background:${c.color}"></i>${c.name}</span>`)).join('') + '<span>coloured where at least half the column shares the group</span>',
    hydro: () => '<span><i style="background:#D55E00"></i>hydrophobic</span><span><i style="background:#0072B2"></i>hydrophilic</span><span>Kyte–Doolittle scale</span>',
    nucleotide: () => Object.entries({ A: AlnKit.NUC.A, C: AlnKit.NUC.C, G: AlnKit.NUC.G, 'T/U': AlnKit.NUC.T }).map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join(''),
    plain: () => '',
  };
  function renderAlignment() {
    const a = P.alignment;
    $('alnCard').hidden = !a; $('alnOpts').hidden = !a;
    $('alnEmpty').hidden = !!a;
    if (!a) {
      const nInc = included().length;
      $('alnEmptyTitle').textContent = nInc >= 2 ? `Ready to align ${nInc} sequences` : 'Add sequences first';
      $('alnEmptyText').textContent = nInc >= 2 ? 'Choose a method above and click Align. Auto lets MAFFT pick a suitable method for your data.'
        : 'Alignments are made from the sequences in step 1. Add at least two sequences there.';
      $('alnEmptyRow').hidden = nInc >= 2;
    }
    updateTabs();
    if (!a) return;
    const cols = keptColumns(), L = a.rows[0].length, n = a.rows.length, dna = a.seqType === 'dna';
    let gaps = 0; for (const r of a.rows) for (const c of r) if (c === '-') gaps++;
    $('trimOn').checked = P.trim.on; $('trimPct').value = P.trim.pct;
    $('trimInfo').textContent = `${cols.length} of ${L} columns go to the tree programs`;
    $('alnMetrics').innerHTML = [['Method', a.method], ['Sequences × columns', `${n} × ${L}`], ['Gaps', (100 * gaps / (n * L)).toFixed(1) + ' %'],
      ['Used for trees', `${cols.length} columns`]].map(([k, v]) => `<div class="metric"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('');
    // colour schemes that fit the sequence type
    const sel = $('alnScheme');
    sel.querySelector('[value=hydro]').hidden = dna; sel.querySelector('[value=nucleotide]').hidden = !dna;
    if ((dna && P.alnView.scheme === 'hydro') || (!dna && P.alnView.scheme === 'nucleotide')) P.alnView.scheme = 'identity';
    sel.value = P.alnView.scheme;
    $('alnRef').innerHTML = '<option value="">Alignment columns</option>' + a.ids.map((id) => `<option value="${id}">${esc(nameOf(id))}</option>`).join('');
    if (!a.ids.includes(P.alnView.ref)) P.alnView.ref = '';
    $('alnRef').value = P.alnView.ref;
    viewer.ref = P.alnView.ref ? AlnKit.refNumbers(a.rows[a.ids.indexOf(P.alnView.ref)]) : null;
    $('alnLegend').innerHTML = SCHEME_LEGEND[P.alnView.scheme](dna) + '<span>Strip under the overview: dark = columns used for trees, light = removed</span>';
    $('alnDownloads').innerHTML = '';
    const dl = (label, fn) => { const b = document.createElement('button'); b.className = 'small'; b.innerHTML = icon('download') + esc(label); b.onclick = fn; $('alnDownloads').appendChild(b); };
    dl('Download alignment', () => download(fileSafe(P.name) + '_alignment.fasta', fastaOf(a.ids, a.rows)));
    if (cols.length < L) dl('Download trimmed alignment', () => download(fileSafe(P.name) + '_alignment_trimmed.fasta', fastaOf(a.ids, treeInputRows())));
    viewer.keep = new Uint8Array(L); for (const c of cols) viewer.keep[c] = 1;
    alnStats();
    renderMotifChips();
    drawOverview(); sizeDetail(); drawDetail();
  }
  function fastaOf(ids, rows) { return ids.map((id, i) => '>' + nameOf(id) + '\n' + rows[i].replace(/(.{60})/g, '$1\n').replace(/\n$/, '') + '\n').join(''); }
  // colour of one residue for the current scheme: [background or null, light text?]
  function residueStyle(ch, c, col, dna) {
    const st = AlnKit.cellStyle(P.alnView.scheme, ch, c, viewer.stats, dna);
    if (!st) return null;
    return [AlnKit.rgba(st[0] === 'accent' ? col.accent : st[0], st[1]), st[2], st[0] === 'accent' ? col.accent : st[0], st[1]];
  }
  function drawOverview() {
    const a = P.alignment, cv = $('overview'); if (!a) return;
    const dpr = window.devicePixelRatio || 1, W = Math.max(300, Math.round(cv.clientWidth * dpr)), H = Math.round(120 * dpr);
    cv.width = W; cv.height = H;
    const n = a.rows.length, L = a.rows[0].length, col = canvasColors(), dna = a.seqType === 'dna';
    const off = document.createElement('canvas'); off.width = L; off.height = n;
    const ctx = off.getContext('2d'), img = ctx.createImageData(L, n);
    const gapRGB = AlnKit.blend(col.soft, 1, col.bg), plainRGB = AlnKit.blend(col.muted, 0.28, col.bg);
    for (let r = 0; r < n; r++) {
      const s = a.rows[r];
      for (let c = 0; c < L; c++) {
        const ch = s[c];
        let rgb;
        if (ch === '-' || ch === '.') rgb = gapRGB;
        else { const st = residueStyle(ch, c, col, dna); rgb = st ? AlnKit.blend(st[2], Math.min(1, st[3] + 0.15), col.bg) : plainRGB; }
        const k = (r * L + c) * 4; img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const g = cv.getContext('2d'), stripH = Math.round(8 * dpr), rowsH = H - stripH - Math.round(3 * dpr);
    g.imageSmoothingEnabled = false;
    g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
    g.drawImage(off, 0, 0, L, n, 0, 0, W, rowsH);
    const keepCol = col.ink, dropCol = toHex(AlnKit.blend(hex6(cssVar('--bad')), 0.3, col.bg));
    for (let c = 0; c < L; c++) { g.fillStyle = viewer.keep[c] ? keepCol : dropCol; g.fillRect(Math.floor(c * W / L), H - stripH, Math.max(1, Math.ceil(W / L)), stripH); }
    if (viewer.motif) {
      g.fillStyle = AlnKit.rgba(MOTIF_COLOR, 0.85);
      const x0 = Math.floor(viewer.motif.c0 * W / L), x1 = Math.ceil((viewer.motif.c1 + 1) * W / L);
      g.fillRect(x0 - 2 * dpr, 0, Math.max(4 * dpr, x1 - x0 + 4 * dpr), rowsH);
    }
    // window currently shown in the detail view
    const sc = $('alnScroll'), cellW = +$('alnZoom').value;
    const c0 = Math.max(0, sc.scrollLeft / cellW), vis = Math.max(1, (sc.clientWidth - NAME_W) / cellW);
    g.strokeStyle = col.ink; g.lineWidth = Math.max(1, dpr);
    g.strokeRect(Math.round(c0 * W / L) + 0.5, 0.5, Math.max(3, Math.round(vis * W / L)), rowsH - 1);
  }
  $('overview').addEventListener('click', (e) => {
    const a = P.alignment; if (!a) return;
    const rect = e.target.getBoundingClientRect(), L = a.rows[0].length, cellW = +$('alnZoom').value;
    const col = Math.floor((e.clientX - rect.left) / rect.width * L);
    const sc = $('alnScroll'); sc.scrollLeft = Math.max(0, col * cellW - (sc.clientWidth - NAME_W) / 2);
  });
  function sizeDetail() {
    const a = P.alignment; if (!a) return;
    const cellW = +$('alnZoom').value;
    $('alnSpacer').style.width = (NAME_W + a.rows[0].length * cellW) + 'px';
    $('alnSpacer').style.height = (headH() + a.rows.length * ROW_H) + 'px';
    $('alnScroll').style.height = Math.min(460, headH() + a.rows.length * ROW_H + 18) + 'px';
  }
  let logoFont = null;
  function drawDetail() {
    const a = P.alignment; if (!a || $('alnCard').hidden) return;
    const sc = $('alnScroll'), cv = $('alnCanvas'), dpr = window.devicePixelRatio || 1;
    const W = sc.clientWidth, H = sc.clientHeight, HH = headH(), dna = a.seqType === 'dna';
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = canvasColors();
    const cellW = +$('alnZoom').value, L = a.rows[0].length, n = a.rows.length;
    const c0 = Math.floor(sc.scrollLeft / cellW), xOff = -(sc.scrollLeft % cellW);
    const r0 = Math.floor(sc.scrollTop / ROW_H), yOff = -(sc.scrollTop % ROW_H);
    const nc = Math.ceil((W - NAME_W) / cellW) + 2, nr = Math.ceil((H - HH) / ROW_H) + 2;
    P.alnView.start = c0;
    g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
    const letters = cellW >= 9, shade = $('alnShowTrim').checked;
    const shadeFill = AlnKit.rgba(col.bg, 0.62);
    g.font = `${Math.min(12, cellW + 1)}px ui-monospace, Consolas, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let r = 0; r < nr && r0 + r < n; r++) {
      const row = a.rows[r0 + r], y = HH + yOff + r * ROW_H;
      for (let k = 0; k < nc && c0 + k < L; k++) {
        const c = c0 + k, ch = row[c], x = NAME_W + xOff + k * cellW;
        const gap = ch === '-' || ch === '.';
        const st = gap ? null : residueStyle(ch, c, col, dna);
        if (st) { g.fillStyle = st[0]; g.fillRect(x, y + 1, cellW, ROW_H - 2); }
        else if (!gap && !letters) { g.fillStyle = AlnKit.rgba(col.muted, 0.18); g.fillRect(x, y + 1, cellW, ROW_H - 2); }
        if (letters && !gap) { g.fillStyle = st ? (st[1] ? '#ffffff' : col.ink) : col.muted; g.fillText(ch, x + cellW / 2, y + ROW_H / 2 + 0.5); }
        if (shade && !viewer.keep[c]) { g.fillStyle = shadeFill; g.fillRect(x, y, cellW, ROW_H); }
      }
    }
    // motif outline
    if (viewer.motif) {
      const x0 = NAME_W + xOff + (viewer.motif.c0 - c0) * cellW, w = (viewer.motif.c1 - viewer.motif.c0 + 1) * cellW;
      g.strokeStyle = MOTIF_COLOR; g.lineWidth = 2.5; g.strokeRect(x0 - 1.5, HH - 2, w + 3, Math.min(H - HH + 2, n * ROW_H - sc.scrollTop + 3));
    }
    // header: ruler, then the sequence logo (or conservation bars when zoomed out)
    g.fillStyle = col.head; g.fillRect(NAME_W, 0, W - NAME_W, HH);
    g.textAlign = 'left'; g.font = '10px system-ui, sans-serif'; g.textBaseline = 'alphabetic';
    const every = cellW >= 8 ? 10 : cellW >= 3 ? 50 : 100;
    for (let k = 0; k < nc && c0 + k < L; k++) {
      const c = c0 + k, x = NAME_W + xOff + k * cellW;
      const num = viewer.ref ? viewer.ref[c] : c + 1;
      if (num && num % every === 0) { g.fillStyle = col.muted; g.fillRect(x + cellW / 2, RULER_H - 5, 1, 4); g.fillText(String(num), x + cellW / 2 + 2, RULER_H - 6); }
    }
    if (logoOn()) {
      if (!logoFont) { g.font = '600 20px ui-monospace, Consolas, monospace'; const m = g.measureText('M'); logoFont = { cap: m.actualBoundingBoxAscent || 14.5, w: m.width || 12 }; }
      g.font = '600 20px ui-monospace, Consolas, monospace'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      const maxB = AlnKit.maxBits(dna), base = RULER_H + LOGO_H - 3;
      for (let k = 0; k < nc && c0 + k < L; k++) {
        const c = c0 + k, x = NAME_W + xOff + k * cellW;
        let yb = base;
        for (const { ch, bits } of AlnKit.logoColumn(a.rows, c, dna)) {
          const h = bits / maxB * (LOGO_H - 6); if (h < 0.8) continue;
          g.save(); g.translate(x + 0.3, yb); g.scale((cellW - 0.6) / logoFont.w, h / logoFont.cap);
          g.fillStyle = AlnKit.letterColor(ch, dna) || col.muted;
          if (!viewer.keep[c] && shade) g.globalAlpha = 0.35;
          g.fillText(ch, 0, 0); g.restore();
          yb -= h;
        }
      }
    } else {
      for (let k = 0; k < nc && c0 + k < L; k++) {
        const c = c0 + k, x = NAME_W + xOff + k * cellW, h = Math.round(viewer.stats.consFrac[c] * 14);
        g.fillStyle = viewer.keep[c] ? col.muted : AlnKit.rgba(col.muted, 0.35); g.fillRect(x, HH - 2 - h, Math.max(1, cellW - (cellW > 3 ? 1 : 0)), h);
      }
    }
    // names column (with the group colour when a groups table is loaded)
    g.fillStyle = col.head; g.fillRect(0, 0, NAME_W, H);
    g.fillStyle = col.line; g.fillRect(NAME_W - 1, 0, 1, H);
    g.font = '12px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let r = 0; r < nr && r0 + r < n; r++) {
      const y = HH + yOff + r * ROW_H;
      if (y < HH - ROW_H) continue;
      const id = a.ids[r0 + r], s = P.seqs.find((x) => x.id === id), grp = s ? groupOfSeq(s) : null;
      let x = 6;
      if (grp) { g.fillStyle = grp.color; g.fillRect(6, y + 4, 8, ROW_H - 8); x = 19; }
      g.fillStyle = id === P.alnView.ref ? col.accent : col.ink;
      g.fillText(clipText(g, nameOf(id), NAME_W - x - 6), x, y + ROW_H / 2 + 0.5);
    }
    g.fillStyle = col.head; g.fillRect(0, 0, NAME_W, HH);
    g.fillStyle = col.muted; g.font = '11px system-ui, sans-serif'; g.textBaseline = 'alphabetic';
    g.fillText(viewer.ref ? 'numbered by ' + clipText(g, nameOf(P.alnView.ref), NAME_W - 90) : 'column', 6, RULER_H - 6);
    g.fillText(logoOn() ? 'sequence logo' : 'conservation', 6, HH - 8);
  }
  function clipText(g, t, w) { if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; }
  $('alnScroll').addEventListener('scroll', () => { requestAnimationFrame(() => { drawDetail(); drawOverview(); }); $('alnTip').hidden = true; });
  $('alnZoom').oninput = () => {
    const sc = $('alnScroll'), old = +$('alnZoom').dataset.prev || 10, now = +$('alnZoom').value;
    const centreCol = (sc.scrollLeft + (sc.clientWidth - NAME_W) / 2) / old;
    $('alnZoom').dataset.prev = now; sizeDetail();
    sc.scrollLeft = Math.max(0, centreCol * now - (sc.clientWidth - NAME_W) / 2);
    drawDetail(); drawOverview();
  };
  $('alnShowTrim').onchange = drawDetail;
  $('alnLogo').onchange = () => { sizeDetail(); drawDetail(); };
  $('alnScheme').onchange = () => { P.alnView.scheme = $('alnScheme').value; markDirty(); renderAlignment(); };
  $('alnRef').onchange = () => { P.alnView.ref = $('alnRef').value; markDirty(); renderAlignment(); if (viewer.motif) runMotif(viewer.motif.pattern, false); };
  $('alnEmptyBtn').onclick = () => showTab('seqs');
  // hover: residue, position and how many sequences share it
  $('alnScroll').addEventListener('mousemove', (e) => {
    const a = P.alignment, tip = $('alnTip'); if (!a) return;
    const sc = $('alnScroll'), rect = sc.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top, HH = headH(), cellW = +$('alnZoom').value;
    if (mx < NAME_W || mx > sc.clientWidth) { tip.hidden = true; return; }
    const c = Math.floor((mx - NAME_W + sc.scrollLeft) / cellW);
    if (c < 0 || c >= a.rows[0].length) { tip.hidden = true; return; }
    const st = viewer.stats, n = a.rows.length, pctOf = (k) => Math.round(100 * k / n);
    const refTxt = viewer.ref ? (viewer.ref[c] ? ` · ${esc(nameOf(P.alnView.ref))} ${a.rows[a.ids.indexOf(P.alnView.ref)][c]}${viewer.ref[c]}` : ` · gap in ${esc(nameOf(P.alnView.ref))}`) : '';
    let html;
    if (my < HH) {
      const k = Math.round(st.consFrac[c] * n);
      html = `<b>Column ${c + 1}</b>${refTxt}<div>${st.cons[c] !== '-' ? `${esc(st.cons[c])} in ${k} of ${n} (${pctOf(k)}%)` : 'gaps only'} · gaps ${Math.round(st.gapFrac[c] * 100)}%</div>${viewer.keep[c] ? '' : '<div class="muted">Removed by trimming</div>'}`;
    } else {
      const r = Math.floor((my - HH + sc.scrollTop) / ROW_H);
      if (r < 0 || r >= n) { tip.hidden = true; return; }
      const row = a.rows[r], ch = row[c];
      let pos = 0; if (ch !== '-' && ch !== '.') for (let i = 0; i <= c; i++) if (row[i] !== '-' && row[i] !== '.') pos++;
      let same = 0; if (pos) for (const x of a.rows) if (x[c].toUpperCase() === ch.toUpperCase()) same++;
      html = `<b>${esc(nameOf(a.ids[r]))}</b><div>${pos ? `${esc(ch)}${pos}` : 'gap'} · column ${c + 1}${refTxt}</div>` +
        (pos ? `<div class="muted">${esc(ch.toUpperCase())} shared by ${same} of ${n} sequences (${pctOf(same)}%)</div>` : '') + (viewer.keep[c] ? '' : '<div class="muted">Column removed by trimming</div>');
    }
    tip.innerHTML = html; tip.hidden = false;
    let x = mx + 16, y = my + 16;
    if (x + tip.offsetWidth > rect.width - 6) x = mx - tip.offsetWidth - 12;
    if (y + tip.offsetHeight > rect.height + 40) y = my - tip.offsetHeight - 10;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  $('alnScroll').addEventListener('mouseleave', () => { $('alnTip').hidden = true; });
  // motifs: find, highlight, jump; found motifs are kept as chips (and offered beside the tree)
  function runMotif(pattern, save = true) {
    const a = P.alignment; if (!a || !pattern.trim()) return;
    pattern = pattern.trim();
    const r = AlnKit.findMotif(a.rows, pattern, a.seqType === 'dna');
    if (r.error) { $('motifInfo').textContent = r.error; return; }
    if (!r.count) { $('motifInfo').textContent = `${pattern} was not found.`; viewer.motif = null; drawDetail(); drawOverview(); return; }
    viewer.motif = { pattern, c0: r.col0, c1: r.col1 };
    const ri = P.alnView.ref ? a.ids.indexOf(P.alnView.ref) : -1;
    const refTxt = ri >= 0 && viewer.ref[r.col0] ? ` · ${nameOf(P.alnView.ref)} ${a.rows[ri][r.col0]}${viewer.ref[r.col0]}` : '';
    $('motifInfo').textContent = `${pattern}: ${r.count} of ${r.total} sequences, columns ${r.col0 + 1}–${r.col1 + 1}${refTxt}` + (r.any > r.count ? ` (${r.any} have it somewhere)` : '');
    if (save && !P.motifs.some((m) => m.pattern.toUpperCase() === pattern.toUpperCase())) { P.motifs.push({ pattern }); markDirty(); }
    renderMotifChips();
    const sc = $('alnScroll'), cw = +$('alnZoom').value;
    sc.scrollLeft = Math.max(0, ((r.col0 + r.col1 + 1) / 2) * cw - (sc.clientWidth - NAME_W) / 2);
    requestAnimationFrame(() => { drawDetail(); drawOverview(); });
  }
  function renderMotifChips() {
    $('motifChips').innerHTML = P.motifs.map((m, i) => `<span class="mchip${viewer.motif && viewer.motif.pattern.toUpperCase() === m.pattern.toUpperCase() ? ' on' : ''}" data-i="${i}" title="Jump to ${esc(m.pattern)}">${esc(m.pattern)}<button data-x="${i}" title="Remove" aria-label="Remove ${esc(m.pattern)}">✕</button></span>`).join('');
  }
  $('motifFind').onclick = () => runMotif($('motifQ').value);
  $('motifQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') runMotif($('motifQ').value); });
  $('motifChips').addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) { const m = P.motifs.splice(+x.dataset.x, 1)[0]; if (viewer.motif && m && viewer.motif.pattern === m.pattern) viewer.motif = null; markDirty(); renderMotifChips(); drawDetail(); drawOverview(); return; }
    const c = e.target.closest('[data-i]'); if (c) runMotif(P.motifs[+c.dataset.i].pattern, false);
  });
  window.addEventListener('resize', () => {
    if (P.alignment && !$('tab-aln').hidden) { drawOverview(); drawDetail(); }
    if (!$('tab-tree').hidden) renderTree();
    if (!$('tab-seqs').hidden && P.seqs.length) renderSeqs();
  });

  // ===================== 6. tree building =====================
  let method = 'fasttree';
  for (const el of document.querySelectorAll('.method')) {
    el.onclick = () => {
      method = el.dataset.m;
      document.querySelectorAll('.method').forEach((x) => { x.classList.toggle('sel', x === el); x.setAttribute('aria-checked', String(x === el)); });
      $('optsNJ').hidden = method !== 'nj'; $('optsFT').hidden = method !== 'fasttree'; $('optsIQ').hidden = method !== 'iqtree';
      $('methodNote').textContent = el.querySelector('span').textContent;
    };
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } };
  }
  $('methodNote').textContent = document.querySelector('.method.sel span').textContent;
  function fillTreeOptions() {
    const dna = isDNA();
    const set = (id, opts) => { const el = $(id), old = el.value; el.innerHTML = opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); if (opts.some(([v]) => v === old)) el.value = old; };
    set('njModel', dna ? [['k2p', 'Kimura 2-parameter'], ['jc', 'Jukes-Cantor'], ['pdist', 'p-distance']] : [['poisson', 'Poisson'], ['pdist', 'p-distance']]);
    set('ftModel', dna ? [['gtr', 'GTR'], ['jc', 'Jukes-Cantor']] : [['lg', 'LG'], ['wag', 'WAG'], ['jtt', 'JTT']]);
    set('iqModel', dna ? [['MFP', 'ModelFinder: choose the best model'], ['GTR+F+G4', 'GTR+F+G4 (fixed)'], ['HKY+F+G4', 'HKY+F+G4 (fixed)']]
      : [['MFP -mset LG,WAG,JTT,Q.pfam', 'ModelFinder: common protein models (LG, WAG, JTT, Q.pfam)'], ['MFP', 'ModelFinder: all protein models (slow)'],
        ['LG+G4', 'LG+G4 (fixed)'], ['WAG+G4', 'WAG+G4 (fixed)'], ['JTT+G4', 'JTT+G4 (fixed)']]);
    coresInfo();
  }
  let buildTimer = null;
  function buildBusy(S, on, t0) {                // S: the session the tree is built for
    clearInterval(buildTimer);
    buildOwner = on ? S : null; if (on) buildT0 = t0; jobButtons(); renderSessionTabs();
    if (on) { const tick = () => ui.html(S, 'buildStatus', pill('', 'Running… ' + fmtTime((performance.now() - t0) / 1000))); tick(); buildTimer = setInterval(tick, 300); }
    else { ui.text(S, 'buildProgress', ''); S.running.tree = null; if (S === cur) { updateTabs(); renderRuns(); } }
  }

  // ---- live progress of the tree programs (read from their output) ----
  let live = null;
  const LIVE_STAGES = {
    iqtree: (mfp) => [...(mfp ? [['model', 'Model selection']] : []), ['start', 'Starting trees'], ['search', 'Tree search'], ['finish', 'Branch support and final tree']],
    fasttree: () => [['nj', 'Starting tree (neighbor-joining)'], ['me', 'Refining the topology'], ['ml', 'Maximum-likelihood search'], ['finish', 'Branch lengths and support']],
  };
  const hms = (t) => { const m = t.match(/(\d+)h:(\d+)m:(\d+)s/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };
  const fmtLeft = (sec) => (sec < 45 ? 'less than a minute' : sec < 90 ? 'about 1 min' : `about ${Math.round(sec / 60)} min`);
  function startLive(S, meth, mfp, label) {
    live = { S, method: meth, label, t0: performance.now(), pts: [], best: [], iter: 0, lnl: null, left: null, leftAt: 0, bestAt: null, pct: null,
      stages: meth === 'nj' ? null : LIVE_STAGES[meth](mfp).map(([id, name]) => ({ id, name, state: 'wait', detail: '' })) };
    if (live.stages) live.stages[0].state = 'run';
    $('livePanel').hidden = !live.stages;
    if (live.stages) { $('liveTitle').textContent = `${label} progress`; $('liveChartTitle').textContent = 'Log-likelihood (higher is better)'; }
    S.running.tree = { text: label + ' starting…', pct: null };
    drawLive();
  }
  function setStage(id, detail) {
    if (!live || !live.stages) return;
    const i = live.stages.findIndex((x) => x.id === id); if (i < 0) return;
    live.stages.forEach((x, k) => { if (k < i) x.state = 'done'; else if (k === i) x.state = 'run'; });
    if (detail != null) live.stages[i].detail = detail;
  }
  function liveLines(text) {
    if (!live || !live.stages) return;
    let m;
    for (const t of text.split('\n')) {
      if (live.method === 'iqtree') {
        if ((m = t.match(/ModelFinder will test up to (\d+)/))) setStage('model', `testing up to ${m[1]} models`);
        else if ((m = t.match(/^Best-fit model: (\S+)/))) setStage('model', m[1] + ' chosen');
        else if (/^Generating \d+ parsimony trees/.test(t)) setStage('start', 'building starting trees');
        else if (/^Computing log-likelihood of \d+ initial trees/.test(t)) setStage('start', 'scoring starting trees');
        else if ((m = t.match(/^Current best score: (-?[\d.]+)/))) { live.lnl = +m[1]; live.best.push([0, +m[1]]); }
        else if (/^Do NNI search/.test(t)) setStage('search', 'improving the best starting trees');
        else if ((m = t.match(/^BETTER TREE FOUND at iteration (\d+): (-?[\d.]+)/))) { live.iter = +m[1]; live.bestAt = +m[1]; live.lnl = +m[2]; live.best.push([+m[1], +m[2]]); setStage('search'); }
        else if ((m = t.match(/^Iteration (\d+) \/ LogL: (-?[\d.]+) \/ Time: (\S+)(?: \((\S+) left\))?/))) {
          live.iter = +m[1]; live.pts.push([+m[1], +m[2]]);
          if (m[4]) { live.left = hms(m[4]); live.leftAt = performance.now(); }
          setStage('search', `iteration ${m[1]}` + (live.bestAt != null ? `, best tree found at ${live.bestAt}` : ''));
        } else if ((m = t.match(/^TREE SEARCH COMPLETED AFTER (\d+) ITERATIONS/))) { setStage('finish', `search finished after ${m[1]} iterations`); live.left = null; }
        else if (/^Testing tree branches by SH-like aLRT/.test(t)) setStage('finish', 'SH-aLRT test');
        else if (/^Creating bootstrap support values/.test(t)) setStage('finish', 'bootstrap support values');
        else if ((m = t.match(/^BEST SCORE FOUND : (-?[\d.]+)/))) live.lnl = +m[1];
      } else {
        if (/^Initial topology in/.test(t)) setStage('me');
        else if ((m = t.match(/^ML-NNI round (\d+): LogLk = (-?[\d.]+)/))) { setStage('ml'); live.iter = +m[1]; live.lnl = +m[2]; live.best.push([+m[1], +m[2]]); }
        else if ((m = t.match(/^(?:Optimize all lengths|Gamma\(\d+\)) ?:? ?LogLk = (-?[\d.]+)/))) { setStage('finish'); live.lnl = +m[1]; live.best.push([live.iter + 1, +m[1]]); }
        else if (/^Total time/.test(t)) live.stages.forEach((x) => (x.state = 'done'));
      }
    }
    drawLive();
  }
  function liveProgress(t) {                     // FastTree rewrites one progress line in place
    if (!live || live.method !== 'fasttree') return;
    let m;
    if ((m = t.match(/Joined\s+(\d+) of\s+(\d+)/))) { setStage('nj', `joined ${m[1]} of ${m[2]}`); live.pct = 10 * m[1] / m[2]; }
    else if ((m = t.match(/ME NNI round\s+(\d+) of\s+(\d+)/)) || (m = t.match(/SPR round\s+(\d+) of\s+(\d+)/))) { setStage('me', `round ${m[1]} of ${m[2]}`); live.pct = 10 + 20 * m[1] / m[2]; }
    else if ((m = t.match(/ML NNI round\s+(\d+) of\s+(\d+)/))) { setStage('ml', `round ${m[1]} of ${m[2]}`); live.pct = 30 + 60 * (m[1] - 1) / m[2]; }
    else if (/Local bootstrap|ML Lengths|ML split tests|Optimizing GTR|Gamma/i.test(t)) { setStage('finish'); live.pct = 92; }
    drawLive();
  }
  function drawLive() {
    if (!live) return;
    const shown = live.S === cur, R = live.S.running;   // a build carries on while another session is shown
    if (live.stages && shown) {
      $('liveStages').innerHTML = live.stages.map((x) => `<div class="stage ${x.state}"><span class="sic">${x.state === 'done' ? icon('check') : x.state === 'run' ? '<span class="spin"></span>' : icon('circle')}</span><div>${esc(x.name)}${x.detail ? `<div class="sd">${esc(x.detail)}</div>` : ''}</div></div>`).join('');
      $('liveLnl').textContent = live.lnl != null ? live.lnl.toFixed(1) : '';
      const svg = $('liveChart'), W = Math.max(200, svg.clientWidth || 300), H = 100;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const best = live.best.slice().sort((p, q) => p[0] - q[0]), pts = live.pts;
      if (best.length + pts.length >= 2) {
        const all = [...best, ...pts], xs = all.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 1);
        const yMax = Math.max(...all.map((p) => p[1])), bestMin = Math.min(...best.map((p) => p[1]), yMax);
        const yMin = Math.max(Math.min(...all.map((p) => p[1])), yMax - Math.max(4, (yMax - bestMin) * 1.6));
        const X = (x) => 6 + (x - x0) / (x1 - x0) * (W - 12), Y = (y) => H - 6 - (Math.max(y, yMin) - yMin) / ((yMax - yMin) || 1) * (H - 14);
        let run = -Infinity, d = '';
        for (const [x, y] of best) { run = Math.max(run, y); d += (d ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(run).toFixed(1); }
        if (best.length && live.iter > best[best.length - 1][0]) d += 'L' + X(live.iter).toFixed(1) + ' ' + Y(run).toFixed(1);
        svg.innerHTML = `<line class="grid" x1="0" x2="${W}" y1="${Y(yMax).toFixed(1)}" y2="${Y(yMax).toFixed(1)}"/>` + pts.map(([x, y]) => `<circle class="pt" cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="2"/>`).join('') + `<path class="best" d="${d}"/>`;
      } else svg.innerHTML = '';
      const left = live.left != null ? Math.max(0, live.left - (performance.now() - live.leftAt) / 1000) : null;
      $('liveInfo').textContent = live.method === 'iqtree'
        ? (live.iter ? `Iteration ${live.iter}` : '') + (left != null ? ` · ${fmtLeft(left)} left` : '') + (live.pts.length ? ' · dots: each iteration, line: best tree so far' : '')
        : (live.iter ? `ML round ${live.iter}` : '');
    }
    if (!R.tree) return;
    const st = live.stages ? live.stages.find((x) => x.state === 'run') : null;
    let pct = live.pct;
    if (live.method === 'iqtree' && live.stages) {
      const i = live.stages.indexOf(st), nS = live.stages.length, w = 100 / nS;
      const left = live.left != null ? Math.max(0, live.left - (performance.now() - live.leftAt) / 1000) : null;
      const frac = st && st.id === 'search' && left != null ? Math.min(0.95, live.iter / (live.iter + Math.max(1, left / Math.max(1, (performance.now() - live.t0) / 1000) * live.iter))) : 0.3;
      pct = i < 0 ? 100 : i * w + frac * w;
    }
    const leftTxt = live.left != null && st && st.id === 'search' ? ' · ' + fmtLeft(Math.max(0, live.left - (performance.now() - live.leftAt) / 1000)) + ' left' : '';
    R.tree = { text: `${live.label}${st ? ' · ' + st.name.toLowerCase() : ''}${leftTxt}`, pct: pct != null ? Math.round(pct) : null };
    if (shown) { updateTabs(); updateRunningCard(); }
  }
  function stopLive(ok) {
    if (!live) return;
    if (live.stages && ok) live.stages.forEach((x) => (x.state = 'done'));
    drawLive();
    if (live.stages && live.S === cur) $('liveInfo').textContent = ok ? `Finished in ${fmtTime((performance.now() - live.t0) / 1000)}` + (live.lnl != null ? ` · log-likelihood ${live.lnl.toFixed(2)}` : '') : 'Stopped';
    live = null;
  }
  setInterval(() => { if (live && live.left != null) drawLive(); }, 5000);
  let runningEngine = null;
  $('btnBuildStop').onclick = () => { if (runningEngine && buildOwner === cur) runningEngine.stop(); };
  $('btnBuild').onclick = async () => {
    if (buildOwner) { toast(`A tree is being built in “${projOf(buildOwner).name}”.`); return; }
    const a = P.alignment, S = cur, proj = P, meth = method;
    if (!a) { toast('Align the sequences first.'); return; }
    const rows = treeInputRows();
    if (rows.length < 3) { toast('At least 3 sequences are needed.'); return; }
    if (!rows[0].length) { toast('No columns left after trimming; lower the gap filter.'); return; }
    const fasta = a.ids.map((id, i) => '>' + id + '\n' + rows[i] + '\n').join('');
    const dna = a.seqType === 'dna';
    const t0 = performance.now();
    const label = { nj: 'Neighbor-Joining', fasttree: 'FastTree', iqtree: 'IQ-TREE' }[meth];
    startLive(S, meth, meth === 'iqtree' && $('iqModel').value.startsWith('MFP'), label);
    $('buildProgress').hidden = meth !== 'nj';
    $('buildLog').textContent = ''; buildBusy(S, true, t0);
    updateTabs(); renderRuns(); renderTree();
    let logText = '';
    const handlers = { onLog: (t) => { ui.log(S, 'buildLog', t); logText += t + '\n'; liveLines(t); },
      onProgress: (t) => { ui.text(S, 'buildProgress', t); liveProgress(t); if (meth === 'nj') { const m = t.match(/(\d+)\s*\/\s*(\d+)/); if (m && S.running.tree) { S.running.tree.pct = Math.round(100 * m[1] / m[2]); if (S === cur) { updateTabs(); updateRunningCard(); } } } } };
    const run = { id: 'r' + proj.nextRun++, method: meth, created: new Date().toISOString(),
      input: { n: rows.length, sites: rows[0].length, trimmed: P.trim.on ? P.trim.pct : null, alnMethod: a.method, alnProgram: a.program, seqType: a.seqType, codon: !!a.codon },
      names: Object.fromEntries(a.ids.map((id) => [id, nameOf(id)])) };
    try {
      if (meth === 'nj') {
        const model = $('njModel').value, boots = +$('njBoot').value, mname = $('njModel').selectedOptions[0].textContent;
        runningEngine = engines.nj;
        const r = await engines.nj.run({ ids: a.ids, seqs: rows, seqType: a.seqType, model, boots, seed: 12345 }, handlers);
        Object.assign(run, { newick: r.newick, ms: r.ms, model: mname + ' distances', support: boots ? `bootstrap (${boots})` : 'none', lnl: null,
          label: 'Neighbor-Joining', settings: { distance: model, bootstrap: boots, seed: 12345 },
          command: `Neighbor-Joining (${APP.name}), ${mname} distances with pairwise deletion${boots ? `, ${boots} bootstrap replicates (seed 12345)` : ''}` });
        if (r.info.saturated) toast(`${r.info.saturated} sequence pair(s) were too different to estimate a distance (set to ${10}).`, 5000);
      } else if (meth === 'fasttree') {
        const m = $('ftModel').value, gamma = $('ftGamma').checked;
        const args = dna ? ['-nt', ...(m === 'gtr' ? ['-gtr'] : [])] : (m === 'jtt' ? [] : ['-' + m]);
        if (gamma) args.push('-gamma');
        runningEngine = engines.fasttree;
        const r = await engines.fasttree.run({ alignment: fasta, args }, handlers);
        const ll = [...logText.matchAll(/LogLk = (-?[\d.]+)/g)].pop();
        const mlabel = (dna ? (m === 'gtr' ? 'GTR' : 'JC') : m.toUpperCase()) + (gamma ? '+G20' : '+CAT');
        Object.assign(run, { newick: r.newick, ms: r.ms, model: mlabel, support: 'SH-like local support', lnl: ll ? +ll[1] : null,
          label: 'FastTree', settings: { args }, command: `FastTree ${VERSIONS.fasttree}: FastTree ${args.join(' ')} alignment.fasta` });
      } else {
        const model = $('iqModel').value, boot = $('iqBoot').value, seed = parseInt($('iqSeed').value, 10) || 1;
        const cores = Math.max(1, +$('iqCores').value || 1), multi = cores > 1;
        let useModel = model, notes = [], sel = null;
        if (multi && model.startsWith('MFP')) {                // one model for all searches
          setStage('model', 'ModelFinder'); drawLive();
          sel = await modelFinderOnce(fasta, model, seed, handlers);
          useModel = sel.best; notes.push(sel.note);
        }
        const args = ['-m', ...useModel.split(' ')];
        if (boot !== 'none') args.push('-B', '1000');
        if (boot === 'ufboot_alrt') args.push('-alrt', '1000');
        args.push('-seed', String(seed), '-redo');
        let r; const ts = performance.now();
        if (multi) { r = await parallelSearches(fasta, args, cores, seed, handlers); notes.push(r.note); }
        else { runningEngine = engines.iqtree; r = await engines.iqtree.run({ alignment: fasta, args }, handlers); }
        if (multi) notes.push(`The ${cores} searches with ${useModel}${boot !== 'none' ? ' and branch support' : ''} ran side by side and took ${fmtTime((performance.now() - ts) / 1000)}.`);
        const rep = r.files.iqtree || '';
        const best = sel ? sel.best : (rep.match(/Best-fit model according to BIC: (\S+)/) || [])[1];
        const lnl = (rep.match(/Log-likelihood of the tree: (-?[\d.]+)/) || [])[1];
        const usedCores = multi ? cores : 1;
        Object.assign(run, { newick: r.files.treefile, ms: usedCores > 1 ? performance.now() - t0 : r.ms, model: best || model, support: boot === 'none' ? 'none' : boot === 'ufboot' ? 'UFBoot (1000)' : 'SH-aLRT / UFBoot (1000 each)',
          lnl: lnl ? +lnl : null, label: 'IQ-TREE', settings: { args: r.args || args, seed: r.seedUsed || seed, cores: usedCores, multi }, report: (notes.length ? `${APP.name} notes\n${'='.repeat(APP.name.length + 6)}\n${notes.join('\n')}\n\n` : '') + rep, log: r.files.log || '',
          command: `IQ-TREE ${VERSIONS.iqtree}: iqtree3 -s alignment.fasta ${(r.args || args).join(' ')}` + (multi ? ` (the best of ${cores} independent searches run side by side${sel ? `; model chosen first with ${sel.command}` : ''})` : '') });
      }
      run.tree = TreeKit.ladderize(TreeKit.midpointRoot(TreeKit.parseNewick(run.newick)));
      proj.runs.push(run); proj.currentRun = run.id;
      stopLive(true);
      buildBusy(S, false);
      ui.html(S, 'buildStatus', pill('good', `${run.label} finished in ${fmtTime(run.ms / 1000)}`));
      if (S === cur) {
        markDirty(); animateNext = true; $('livePanel').hidden = true;
        renderRuns(); renderTree(); updateTabs();
        $('viewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else { sessionChanged(S); jobFinished(S, `The ${run.label} tree of “${proj.name}” is ready.`); }
    } catch (e) {
      stopLive(false); buildBusy(S, false);
      ui.html(S, 'buildStatus', e.message === 'stopped' ? pill('warn', 'Stopped') : pill('bad', e.message));
      if (e.message !== 'stopped' && S === cur) document.querySelector('#buildLog').parentElement.open = true;
      jobFinished(S);
    } finally { runningEngine = null; releaseIqPool(); }
  };

  // ---- several processor cores: extra IQ-TREE workers (each IQ-TREE in the browser uses one core) ----
  const iqPool = [engines.iqtree];
  function iqWorkers(k) {
    while (iqPool.length < k) { const e = makeEngine('IQ-TREE', ['src-shared', 'src-iq-glue', 'src-iq-runner'], 'wasm-iq', null); e.start(); iqPool.push(e); }
    return iqPool.slice(0, k);
  }
  function releaseIqPool() { for (const e of iqPool.splice(1)) { try { e.worker.terminate(); } catch (er) { /* gone */ } } }
  const stopAll = (pool) => ({ stop: () => pool.forEach((e) => { if (e.busy) e.stop(); }) });
  function bestBIC(rep) {                        // the best model in an IQ-TREE report and its BIC
    const i = rep.indexOf('List of models sorted by BIC'); if (i < 0) return null;
    for (const line of rep.slice(i).split('\n').slice(1)) {
      const t = line.trim().split(/\s+/); if (!t[0] || t[0] === 'Model') continue;
      const nums = t.slice(1).filter((x) => /^-?\d[\d.]*(e[-+]?\d+)?$/i.test(x)).map(Number);
      if (nums.length >= 6) return { model: t[0], logl: nums[0], bic: nums[5] };
    }
    return null;
  }
  // Before several searches run side by side, ModelFinder runs once (exactly as in a normal IQ-TREE run, one core),
  // so that every search uses the same model; the worker is stopped as soon as ModelFinder has saved its results.
  async function modelFinderOnce(fasta, model, seed, handlers) {
    const args = ['-m', 'MF', ...model.split(' ').slice(1), '-seed', String(seed), '-redo'];   // 'MFP -mset X' -> '-m MF -mset X'
    runningEngine = engines.iqtree;
    const t0 = performance.now(); let sample = 0, best = null;
    const got = await new Promise((resolve, reject) => {
      let early = false;
      engines.iqtree.run({ alignment: fasta, needTree: false, earlyModel: true, args }, {
        onLog: (t) => { const ss = t.match(/sample size: (\d+)/); if (ss) sample = +ss[1]; const b = t.match(/Best-fit model: (\S+) chosen according to BIC/); if (b) best = b[1]; handlers.onLog(t); },
        onProgress: handlers.onProgress,
        onEarly: (msg) => { early = true; resolve({ bytes: msg.files.model }); setTimeout(() => engines.iqtree.stop(), 0); },   // the rest of that run is not needed
      }).then((r) => resolve({ report: r.files.iqtree || '' })).catch((err) => { if (!early) reject(err); });
    });
    const n = sample || (fasta.split('\n')[1] || '').length, all = [];
    if (got.bytes) {
      const txt = await new Response(new Blob([got.bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      for (const l of txt.split('\n')) {
        const q = l.match(/^([A-Za-z0-9.+_{}-]+): (-?\d[\d.eE+-]*) (\d+) /);
        if (q) all.push({ model: q[1], logl: +q[2], df: +q[3], bic: -2 * +q[2] + +q[3] * Math.log(n) });
      }
      all.sort((a, b) => a.bic - b.bic);
    } else if (got.report) { const b = bestBIC(got.report); if (b) all.push(b); }
    best = best || (all[0] && all[0].model);
    if (!best) throw new Error('ModelFinder gave no result');
    const secs = (performance.now() - t0) / 1000;
    const table = all.slice(0, 10).map((r) => `  ${r.model.padEnd(18)} ${r.logl.toFixed(3).padStart(14)} ${String(r.df).padStart(4)} ${r.bic.toFixed(3).padStart(14)}`).join('\n');
    return { best, secs, command: 'iqtree3 -s alignment.fasta ' + args.join(' '),
      note: `Model selection: ModelFinder (${model}) ran once, before the searches, and took ${fmtTime(secs)}; best-fit model according to BIC: ${best}.` +
        (all.length > 1 ? `\nBest 10 of the ${all.length} models fitted (BIC with sample size ${n}):\n  ${'Model'.padEnd(18)} ${'LogL'.padStart(14)} ${'df'.padStart(4)} ${'BIC'.padStart(14)}\n${table}` : '') };
  }
  async function parallelSearches(fasta, args, k, seed, handlers) {
    const pool = iqWorkers(k); runningEngine = stopAll(pool);
    const seeds = pool.map((_, i) => seed + i * 1009);
    const argsFor = (i) => args.map((x, j) => (args[j - 1] === '-seed' ? String(seeds[i]) : x));
    const res = await Promise.all(pool.map((e, i) => e.run({ alignment: fasta, args: argsFor(i) }, i === 0 ? handlers : {})));
    const lnl = res.map((r) => { const m = (r.files.iqtree || '').match(/Log-likelihood of the tree: (-?[\d.]+)/); return m ? +m[1] : -Infinity; });
    let bi = 0; lnl.forEach((x, i) => { if (x > lnl[bi]) bi = i; });
    return Object.assign(res[bi], { seedUsed: seeds[bi], args: argsFor(bi),
      note: `Independent tree searches: ${k}, one per core (seeds ${seeds.join(', ')}); log-likelihoods ${lnl.map((x) => x.toFixed(3)).join(', ')}. Kept the search with seed ${seeds[bi]}.` });
  }
  function fillCores() {
    const hc = Math.max(1, navigator.hardwareConcurrency || 1), max = Math.max(1, Math.min(8, hc)), cur = +$('iqCores').value || 1;
    $('iqCores').innerHTML = Array.from({ length: max }, (_, i) => `<option value="${i + 1}">${i + 1}${i ? '' : ' (normal)'}</option>`).join('');
    $('iqCores').value = String(Math.min(cur, max));
    $('iqCores').disabled = max < 2;
    coresInfo();
  }
  function coresInfo() {                         // what the extra cores will do with the current settings
    const hc = Math.max(1, navigator.hardwareConcurrency || 1), k = +$('iqCores').value || 1;
    $('iqCoresInfo').textContent = k < 2 ? `A normal IQ-TREE run on one processor core (this computer has ${hc}).`
      : `${k} complete searches with different random seeds run at the same time, one per core, and the tree with the best log-likelihood is kept. ` +
        (k <= hc - 1 ? 'This takes about as long as one search.' : `This computer has ${hc} cores, so expect it to take longer than one search.`);
  }
  $('iqCores').addEventListener('change', coresInfo);
  fillCores();

  function currentRun() { return P.runs.find((r) => r.id === P.currentRun) || null; }

  // ---- trees made elsewhere: Newick (one or more trees) or Nexus (with a translate table) ----
  function parseTreeText(text) {
    const out = [];
    if (/^\s*#nexus/i.test(text)) {
      const block = (text.match(/begin\s+trees\s*;([\s\S]*?)\bend(?:block)?\s*;/i) || [])[1] || '';
      const tr = {}, tm = block.match(/translate\s+([\s\S]*?);/i);
      if (tm) for (const m of tm[1].matchAll(/(\S+)\s+('(?:[^']|'')*'|[^,]+)\s*(?:,|$)/g)) tr[m[1]] = m[2].trim().replace(/^'(.*)'$/s, '$1').replace(/''/g, "'");
      for (const m of block.matchAll(/\btree\s+([^=]+?)\s*=\s*((?:\[[^\]]*\]\s*)*)([^;]+;)/gi)) {
        const t = TreeKit.parseNewick(m[3]);
        if (Object.keys(tr).length) for (const l of TreeKit.leaves(t)) if (tr[l.name] != null) l.name = tr[l.name];
        out.push({ name: m[1].trim().replace(/^'(.*)'$/, '$1'), tree: t });
      }
    } else {
      for (const part of text.replace(/\[[^\]]*\]/g, '').split(';').map((x) => x.trim()).filter((x) => x.startsWith('('))) out.push({ name: '', tree: TreeKit.parseNewick(part + ';') });
    }
    return out;
  }
  const importTreeFile = quick('opening the tree file', importTreeFileNow);
  async function importTreeFileNow(f) {
    try {
      const trees = parseTreeText(await f.text()).filter((x) => TreeKit.leaves(x.tree).length >= 2);
      if (!trees.length) throw new Error('no tree found (a Newick or Nexus file is expected)');
      const take = trees.slice(0, 20);
      for (const [i, x] of take.entries()) {
        const leaves = TreeKit.leaves(x.tree), sup = TreeKit.allNodes(x.tree).some((n) => n.children.length && TreeKit.supportValue(n, 1) != null);
        const run = { id: 'r' + P.nextRun++, method: 'imported', imported: true, file: f.name, created: new Date().toISOString(),
          label: 'Imported' + (x.name ? ': ' + x.name : take.length > 1 ? ' tree ' + (i + 1) : ''), tree: x.tree, newick: TreeKit.toNewick(x.tree), ms: 0, lnl: null,
          model: '', support: sup ? 'from the file' : 'none', command: 'imported from ' + f.name, input: { n: leaves.length, sites: 0, seqType: P.seqType, alnMethod: 'imported' } };
        P.runs.push(run); P.currentRun = run.id;
      }
      markDirty(); showTab('tree');
      toast(`Opened ${take.length} tree${take.length > 1 ? 's' : ''} from ${f.name}` + (trees.length > 20 ? ' (the first 20)' : '') + '.', 4000);
    } catch (e) { toast('Could not read the tree: ' + e.message, 6000); }
  }
  $('treeFile').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importTreeFile(f); };
  $('treeOpenFile').onclick = () => $('treeFile').click();
  $('treeOpenFile2').onclick = () => $('treeFile').click();
  const thumbCache = new Map();
  function thumbOf(run) {
    const key = run.id + ':' + hashString(JSON.stringify(run.tree));
    if (!thumbCache.has(key)) thumbCache.set(key, TreeKit.thumbnail(run.tree, 220, 90));
    return thumbCache.get(key);
  }
  function ringSVG(pct) {
    const r = 26, C = 2 * Math.PI * r, p = pct == null ? 0.25 : Math.max(0.02, Math.min(1, pct / 100));
    return `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="bgc" cx="32" cy="32" r="${r}" fill="none" stroke-width="6"/><circle class="fgc" cx="32" cy="32" r="${r}" fill="none" stroke-width="6" stroke-linecap="round" transform="rotate(-90 32 32)" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}"/><text x="32" y="36.5" text-anchor="middle">${pct == null ? '…' : pct + '%'}</text></svg>`;
  }
  function renderRuns() {
    const busy = !!running.tree;
    $('runsCard').hidden = !P.runs.length && !busy;
    const cards = P.runs.map((r, i) => `<div class="tcard${r.id === P.currentRun ? ' cur' : ''}" data-id="${r.id}" title="Show this tree">
      <div class="thumb">${thumbOf(r)}</div>
      <div class="tt">${i + 1} · ${esc(r.label)}${r.id === P.currentRun ? '<span class="vbadge">showing</span>' : ''}</div>
      <div class="tm">${r.imported ? 'from ' + esc(r.file || 'a file') : esc(r.model || '') + ' · ' + esc(r.support || '')}</div>
      <div class="tm">${r.imported ? `${r.input.n} tips · support ${esc(r.support || 'none')}` : `${r.lnl != null ? 'log-likelihood ' + r.lnl.toFixed(2) + ' · ' : ''}${fmtTime(r.ms / 1000)} · ${r.input.n} × ${r.input.sites}`}</div>
      <div class="tm">${new Date(r.created).toLocaleString()}</div>
      <div class="ta"><button class="small" data-act="view">View</button><button class="small" data-act="nwk">Newick</button>${r.report ? '<button class="small" data-act="rep">Report</button>' : ''}<button class="small" data-act="del" title="Delete this tree">✕</button></div>
    </div>`);
    if (busy) cards.push(`<div class="tcard running" id="runCard"><div id="runRing">${ringSVG(running.tree.pct)}</div><div class="tt">${esc(live && live.S === cur ? live.label : 'Building a tree')}</div><div class="tm" id="runCardInfo">${esc(running.tree.text)}</div></div>`);
    $('runsBody').innerHTML = cards.join('');
  }
  function updateRunningCard() {
    if (!running.tree || !$('runRing')) return;
    $('runRing').innerHTML = ringSVG(running.tree.pct);
    $('runCardInfo').textContent = running.tree.text;
  }
  $('runsBody').addEventListener('click', (e) => {
    const card = e.target.closest('.tcard[data-id]'); if (!card) return;
    const id = card.dataset.id, run = P.runs.find((r) => r.id === id); if (!run) return;
    const b = e.target.closest('button'), act = b ? b.dataset.act : 'view';
    if (act === 'view') { P.currentRun = id; renderRuns(); renderTree(); updateTabs(); }
    else if (act === 'nwk') exportNewick(run);
    else if (act === 'rep') download(fileSafe(P.name) + '_' + run.id + '_iqtree_report.txt', run.report);
    else if (act === 'del' && confirm('Delete this tree?')) {
      P.runs = P.runs.filter((r) => r.id !== id); undoStacks.delete(id);
      if (P.currentRun === id) P.currentRun = P.runs.length ? P.runs[P.runs.length - 1].id : null;
      markDirty(); renderRuns(); renderTree(); updateTabs();
    }
  });

  // ===================== 7. tree viewer =====================
  let drawn = null;               // last render: { index, run, res, disp } for clicks and hovering
  let animateNext = false;        // grow the next tree from the root (after a run finishes)
  let zoom = 1;
  const V = () => P.view;
  const orig = (n) => (n && n._orig) || n;   // nodes of the collapsed-support view point to the real nodes
  function displayName(leaf, run) {
    const s = P.seqs.find((x) => x.id === leaf.name);
    return s ? s.name : (run && run.names && run.names[leaf.name]) || leaf.name;
  }
  const seqOfLeaf = (leaf) => P.seqs.find((x) => x.id === leaf.name) || null;
  function viewTree(run) { return V().contract > 0 ? TreeKit.contract(run.tree, V().contract) : run.tree; }
  function treeOptions(run, forExport) {
    const v = V(), meta = metaColouring(run);
    const q = forExport ? '' : $('vSearch').value.trim().toLowerCase();
    return {
      layout: v.layout, phylogram: v.phylo, fontSize: v.font, style: v.style, support: v.support, supportMin: v.supMin, supportMid: v.supMid,
      italic: v.italic, align: v.align, labelOf: (n) => displayName(n, run),
      tipColor: meta && v.nameColors ? meta.colorOf : null, groupColor: meta ? meta.colorOf : null,
      legend: meta ? meta.legend : null, legendTitle: meta ? meta.title : null,
      highlight: q ? (n) => displayName(n, run).toLowerCase().includes(q) : null,
      columns: dataColumns(run),
      curved: !!v.curved, cladeFill: v.cladeFill || 'band', names: v.names !== false, rootName: run.rootName || '',
      ...asrOptions(run),
    };
  }
  function syncViewControls() {
    const v = V();
    const on = (id, val) => document.querySelectorAll(`#${id} button`).forEach((b) => b.classList.toggle('on', b.dataset.v === val));
    on('segLayout', v.layout); on('segBranch', v.phylo ? 'phylo' : 'clado'); on('segStyle', v.style); on('segSupport', v.support);
    on('segCurve', v.curved ? 'curved' : 'straight'); on('segFill', v.cladeFill || 'band');
    $('vNames').checked = v.names !== false; $('vPalette').value = PALETTES[v.palette] ? v.palette : 'cb';
    $('vSupMin').value = v.supMin; $('vSupMid').value = v.supMid; $('vFont').value = v.font;
    $('vItalic').checked = v.italic; $('vAlign').checked = v.align; $('vNameColors').checked = v.nameColors;
    $('vContract').value = v.contract; $('vContractVal').textContent = v.contract ? String(v.contract) : 'off';
    $('vSupMin').disabled = $('vSupMid').disabled = v.support === 'off';
    $('apOn').checked = !!v.aln.on; $('apWidth').value = v.aln.width;
  }
  let panelSig = '';
  function refreshTreePanels() {                 // the option panels that list things from the project
    renderColumnsPanel(); fillAlnWindowOptions(); fillAsrPop();
  }
  function renderTree(opts = {}) {
    const run = currentRun();
    $('viewCard').hidden = !run; $('viewOpts').hidden = !run;
    $('treeEmpty').hidden = !!run || !P.alignment || !$('livePanel').hidden;
    if (!run || $('tab-tree').hidden) return;
    syncViewControls();
    const sig = [run.id, (P.motifs || []).length, P.meta ? (P.meta.cols || []).join(',') : '', P.domains ? P.domains.date : '', run.asr ? run.asr.date : '', P.alignment ? P.alignment.date : ''].join('|');
    if (sig !== panelSig) { panelSig = sig; refreshTreePanels(); }
    const idx = P.runs.indexOf(run);
    $('viewTitle').innerHTML = `${idx + 1} · ${esc(run.label)}<small>${run.imported ? 'from ' + esc(run.file || 'a file') : esc([run.model, run.support].filter(Boolean).join(' · '))}</small>`;
    const box = $('treeBox'), v = V();
    const before = opts.animate === 'slide' ? labelPositions() : null;
    const keep = opts.keepScroll ? { l: box.scrollLeft, t: box.scrollTop } : null;
    const disp = viewTree(run);
    const width = v.layout === 'rect' ? Math.max(500, box.clientWidth - 4)
      : Math.max(520, Math.min(box.clientWidth - 4, window.innerHeight * (v.layout === 'half' ? 1.45 : 0.78) + (P.meta ? 220 : 0)));
    const res = TreeKit.render(disp, Object.assign(treeOptions(run), { width }));
    box.style.setProperty('--paper', res.theme.bg);
    $('minimap').style.setProperty('--paper', res.theme.bg);
    box.innerHTML = res.svg;
    drawn = { index: res.index, run, res, disp };
    applyZoom();
    if (keep) { box.scrollLeft = keep.l; box.scrollTop = keep.t; }
    if (animateNext) { animateNext = false; growAnimation(); } else if (before) slideAnimation(before);
    updateMinimap(true);
    $('vUndo').disabled = !(undoStacks.get(run.id) || []).length;
    $('runDetails').textContent = runDetails(run);
  }
  function runDetails(run) {
    const i = run.input, a = P.alignment;
    if (run.imported) return [`${APP.name} ${APP.version} · ${new Date(run.created).toLocaleString()}`, `Tree imported from ${run.file || 'a file'} (${i.n} tips; branch support: ${run.support || 'none'}).`,
      `Displayed: ${({ rect: 'rectangular', circular: 'circular', half: 'half-circle', unrooted: 'unrooted' })[V().layout]} layout, rooted as in the file unless you re-rooted it.`].join('\n');
    const lines = [
      `${APP.name} ${APP.version} · ${new Date(run.created).toLocaleString()}`,
      `Sequences: ${i.n} ${i.seqType === 'dna' ? (i.codon ? 'protein-coding DNA' : 'DNA') : 'protein'} sequences`,
      `Alignment: ${i.alnProgram && i.alnProgram !== 'none' ? i.alnProgram + ', ' : ''}${i.alnMethod}`,
      `Trimming: ${i.trimmed != null ? `columns with more than ${i.trimmed}% gaps removed${i.codon ? ' (whole codons)' : ''}` : 'none'}; ${i.sites} columns used`,
      `Tree: ${run.command}`,
      `Model: ${run.model}${run.lnl != null ? ` · log-likelihood ${run.lnl}` : ''}`,
      `Branch support: ${run.support}`,
      `Run time: ${fmtTime(run.ms / 1000)} (in the browser${run.settings && run.settings.cores > 1 ? `, ${run.settings.cores} searches side by side on ${run.settings.cores} processor cores` : ', one processor core'})`,
      `Displayed: ${({ rect: 'rectangular', circular: 'circular', half: 'half-circle', unrooted: 'unrooted' })[V().layout]} layout${V().layout === 'unrooted' ? '' : ', rooted at the midpoint unless you re-rooted it'}${V().contract ? `; branches with support below ${V().contract} shown as unresolved` : ''}.`,
    ];
    if (a && run.input.alnMethod !== a.method) lines.push('Note: the current alignment differs from the one used for this tree.');
    return lines.join('\n');
  }

  // ---- toolbar ----
  const segClick = (id, fn) => document.querySelectorAll(`#${id} button`).forEach((b) => (b.onclick = () => { fn(b.dataset.v); markDirty(); renderTree({ animate: 'slide' }); }));
  segClick('segLayout', (x) => { V().layout = x; });
  segClick('segBranch', (x) => { V().phylo = x === 'phylo'; });
  segClick('segStyle', (x) => { V().style = x; });
  segClick('segSupport', (x) => { V().support = x; });
  segClick('segCurve', (x) => { V().curved = x === 'curved'; });
  segClick('segFill', (x) => { V().cladeFill = x; });
  $('vNames').onchange = () => { V().names = $('vNames').checked; markDirty(); renderTree({ animate: 'slide' }); };
  // the palette menu, grouped, from PALETTE_LIST; the strip under it shows the colours
  $('vPalette').innerHTML = [...new Set(PALETTE_LIST.map((p) => p.group))].map((g) => `<optgroup label="${esc(g)}">` +
    PALETTE_LIST.filter((p) => p.group === g).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('') + '</optgroup>').join('');
  function showPaletteStrip() {
    const p = PALETTES[curPaletteId], cs = p.ramp ? groupColors(MAX_GROUP_COLOURS) : p.colors;
    $('palStrip').innerHTML = cs.map((c) => `<i style="background:${c}"></i>`).join('');
    $('palStrip').title = p.ramp ? 'Ordered: spread from dark to light over your groups' : `${cs.length} colours; more groups than that are grey`;
  }
  $('vPalette').onchange = () => { V().palette = $('vPalette').value; usePalette(); markDirty(); renderSeqs(); renderTree({ keepScroll: true }); if (P.alignment && !$('tab-aln').hidden) drawDetail(); };
  // one click to the look of the example figures: half circle, curved branches, clade wedges, no names
  $('vElegant').onclick = () => {
    const v = V(), run = currentRun();
    Object.assign(v, { layout: 'half', phylo: false, curved: true, cladeFill: 'wedge', names: false, align: false });
    if (v.support === 'numbers') v.support = 'dots';
    if (P.meta && run) {
      if (!TreeKit.allNodes(run.tree).some((n) => n.color)) colourCladesByGroup(true);
      const key = 'meta:' + P.meta.headers[P.meta.col];
      if (!(v.columns || []).length) v.columns = [{ key, type: 'strip' }];
    }
    markDirty(); renderColumnsPanel(); renderTree({ animate: 'slide' });
  };
  $('vClassic').onclick = () => {
    Object.assign(V(), { layout: 'rect', phylo: true, curved: false, cladeFill: 'band', names: true });
    markDirty(); renderTree({ animate: 'slide' });
  };
  $('vCladeGroups').onclick = () => colourCladesByGroup(false);
  $('vCladeClear').onclick = () => {
    const run = currentRun(); if (!run) return;
    if (!run.rootName && !TreeKit.allNodes(run.tree).some((n) => n.color || n.cladeLabel || n.labelColor)) { toast('This tree has no clade colours or names.'); return; }
    edit((r) => { for (const n of TreeKit.allNodes(r.tree)) { delete n.color; delete n.cladeLabel; delete n.labelColor; delete n.grp; delete n.autoLabel; } delete r.rootName; delete r.autoRoot; });
  };
  const numIn = (id, key) => ($(id).onchange = () => { V()[key] = Math.max(0, Math.min(100, +$(id).value || 0)); markDirty(); renderTree({ keepScroll: true }); });
  numIn('vSupMin', 'supMin'); numIn('vSupMid', 'supMid');
  const chk = (id, key, anim) => ($(id).onchange = () => { V()[key] = $(id).checked; markDirty(); renderTree(anim ? { animate: 'slide' } : { keepScroll: true }); });
  chk('vItalic', 'italic'); chk('vAlign', 'align', true); chk('vNameColors', 'nameColors');
  $('vFont').oninput = () => { V().font = +$('vFont').value; renderTree(); };
  $('vContract').oninput = () => { $('vContractVal').textContent = +$('vContract').value ? $('vContract').value : 'off'; };
  $('vContract').onchange = () => { V().contract = +$('vContract').value; markDirty(); renderTree({ animate: 'slide' }); };
  $('vSearch').oninput = () => renderTree({ keepScroll: true });
  function edit(fn) {                         // every tree edit can be undone
    const run = currentRun(); if (!run) return;
    const st = undoStacks.get(run.id) || []; st.push(JSON.stringify({ tree: run.tree, rootName: run.rootName || null, autoRoot: !!run.autoRoot })); if (st.length > 40) st.shift(); undoStacks.set(run.id, st);
    const res = fn(run); if (res) run.tree = res;
    markDirty(); renderTree({ animate: 'slide' }); renderRuns();
  }
  $('vMidpoint').onclick = () => edit((run) => TreeKit.midpointRoot(run.tree));
  let ladderDir = true;
  $('vLadder').onclick = () => { ladderDir = !ladderDir; edit((run) => TreeKit.ladderize(run.tree, ladderDir)); };
  $('vUndo').onclick = () => {
    const run = currentRun(); const st = run && undoStacks.get(run.id);
    if (st && st.length) {
      const u = JSON.parse(st.pop());
      run.tree = u.tree; if (u.rootName) run.rootName = u.rootName; else delete run.rootName; if (u.autoRoot) run.autoRoot = true; else delete run.autoRoot;
      markDirty(); renderTree({ animate: 'slide' }); renderRuns();
    }
  };

  // ---- data columns next to the names ----
  function columnSources() {
    const out = [];
    if (P.meta) P.meta.headers.forEach((h, col) => {
      if (!col) return;
      const vals = P.meta.rows.map((r) => (r[col] || '').trim()).filter(Boolean);
      const numeric = vals.length > 0 && vals.every((x) => /^-?\d+(\.\d+)?(e-?\d+)?%?$/i.test(x));
      out.push({ key: 'meta:' + h, title: h, numeric, col });
    });
    out.push({ key: 'len', title: isDNA() ? 'Length (bp)' : 'Length (aa)', numeric: true });
    if (P.domains) out.push({ key: 'dom', title: 'Protein domains (Pfam)', numeric: false, domains: true });
    if (isDNA()) out.push({ key: 'gc', title: 'GC (%)', numeric: true });
    if (P.alignment) out.push({ key: 'gaps', title: 'Gaps in alignment (%)', numeric: true });
    return out;
  }
  function dataColumns(run) {
    const v = V(), cols = [], srcs = new Map(columnSources().map((x) => [x.key, x]));
    const a = P.alignment, rowOf = a ? new Map(a.ids.map((id, i) => [id, a.rows[i]])) : new Map();
    for (const c of v.columns || []) {
      const src = srcs.get(c.key); if (!src) continue;
      if (c.key.startsWith('meta:')) {
        if (!src.numeric || c.type === 'strip') { const mc = metaColouring(run, src.col); if (mc) cols.push({ type: 'strip', title: src.title, color: mc.colorOf, legend: mc.legend }); }
        else { const rows = metaRows(run); cols.push({ type: c.type === 'heat' ? 'heat' : 'bar', title: src.title, value: (l) => { const r = rows && rows.get(l.name); const x = r ? parseFloat(r[src.col]) : NaN; return isFinite(x) ? x : null; } }); }
      } else {
        const type = c.type === 'heat' ? 'heat' : 'bar';
        if (c.key === 'len') cols.push({ type, title: src.title, value: (l) => { const q = seqOfLeaf(l); return q ? q.seq.replace(/[-.]/g, '').length : null; } });
        else if (c.key === 'gc') cols.push({ type, title: src.title, value: (l) => { const q = seqOfLeaf(l); if (!q) return null; const d = q.seq.toUpperCase().replace(/[^ACGTU]/g, ''); return d.length ? 100 * (d.match(/[GC]/g) || []).length / d.length : null; } });
        else if (c.key === 'dom') { const d = domainColumn(); if (d) cols.push(d); }
        else if (c.key === 'gaps') cols.push({ type, title: src.title, value: (l) => { const r = rowOf.get(l.name); return r ? 100 * (r.match(/[-.]/g) || []).length / r.length : null; } });
      }
    }
    if (v.aln.on && a && v.layout === 'rect') { const w = alnWindowColumn(); if (w) cols.push(w); }
    return cols;
  }
  function alnWindowColumn() {
    const a = P.alignment, v = V(), L = a.rows[0].length, width = Math.max(10, Math.min(200, +v.aln.width || 40));
    let start = Math.max(0, Math.min(L - width, P.alnView.start || 0)), mark = null, title = 'Alignment';
    if (v.aln.win && v.aln.win.startsWith('motif:')) {
      const pat = v.aln.win.slice(6), r = AlnKit.findMotif(a.rows, pat, a.seqType === 'dna');
      if (r.count) { const mid = Math.floor((r.col0 + r.col1) / 2); start = Math.max(0, Math.min(L - width, mid - Math.floor(width / 2))); mark = [r.col0 - start, r.col1 - start + 1]; title = pat; }
    }
    const rowOf = new Map(a.ids.map((id, i) => [id, a.rows[i]]));
    const stats = alnStats(), dna = a.seqType === 'dna', scheme = P.alnView.scheme;
    const dark = V().style === 'dark', paper = dark ? '#1c1c1a' : '#ffffff', ink = dark ? '#ecebe6' : '#1d1d1b', accent = dark ? '#6ba6e8' : '#2f6fb0';
    const refRow = P.alnView.ref && rowOf.get(P.alnView.ref), ref = refRow ? AlnKit.refNumbers(refRow) : null;
    const ruler = [];
    for (let i = 0; i < width; i++) { const num = ref ? ref[start + i] : start + i + 1; if (num && num % 10 === 0) ruler.push({ i, label: String(num) }); }
    return { type: 'aln', title: title + (ref ? ` · numbered by ${nameOf(P.alnView.ref)}` : ' · alignment columns'), width, ruler, mark,
      seq: (leaf) => { const r = rowOf.get(leaf.name); return r ? r.slice(start, start + width) : null; },
      cell: (ch, i) => {
        const st = AlnKit.cellStyle(scheme, ch, start + i, stats, dna);
        if (!st) return [null, ink];
        return [toHex(AlnKit.blend(st[0] === 'accent' ? accent : st[0], st[1], paper)), st[2] ? '#ffffff' : ink];
      } };
  }
  function renderColumnsPanel() {
    const v = V(), srcs = columnSources();
    const on = new Map((v.columns || []).map((c) => [c.key, c.type]));
    const row = (x) => `<div class="crow"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-key="${esc(x.key)}" ${on.has(x.key) ? 'checked' : ''}> ${esc(x.title)}</label>` +
      (x.domains ? '<span class="small muted">diagram (rectangular layout)</span>' : x.numeric ? `<select data-type="${esc(x.key)}"><option value="bar">Bars</option><option value="heat"${on.get(x.key) === 'heat' ? ' selected' : ''}>Heatmap</option>${x.key.startsWith('meta:') ? `<option value="strip"${on.get(x.key) === 'strip' ? ' selected' : ''}>Colour strip</option>` : ''}</select>` : '<span class="small muted">colour strip</span>') + '</div>';
    const meta = srcs.filter((x) => x.key.startsWith('meta:')), own = srcs.filter((x) => !x.key.startsWith('meta:'));
    $('colsBody').innerHTML = (meta.length ? '<h4>From your groups table</h4>' + meta.map(row).join('') : '<div class="small muted">Load a groups table to add your own columns (groups as colour strips, numbers as bars or heatmaps).</div>') +
      '<h4>From the sequences</h4>' + own.map(row).join('') + '<div class="small muted">Shown next to the names in the rectangular and circular layouts.</div>';
  }
  $('colsPop').addEventListener('toggle', () => { if ($('colsPop').open) renderColumnsPanel(); });
  $('colsBody').addEventListener('change', (e) => {
    const v = V(), key = e.target.dataset.key || e.target.dataset.type; if (!key) return;
    const cb = $('colsBody').querySelector(`input[data-key="${CSS.escape(key)}"]`), ty = $('colsBody').querySelector(`select[data-type="${CSS.escape(key)}"]`);
    v.columns = (v.columns || []).filter((c) => c.key !== key);
    if (cb && cb.checked) v.columns.push({ key, type: ty ? ty.value : 'strip' });
    markDirty(); renderTree({ keepScroll: true });
  });
  function fillAlnWindowOptions() {
    const v = V();
    const opts = [['view', 'Where the alignment view is now'], ...P.motifs.map((m) => ['motif:' + m.pattern, 'Motif ' + m.pattern])];
    $('apWin').innerHTML = opts.map(([val, t]) => `<option value="${esc(val)}">${esc(t)}</option>`).join('');
    $('apWin').value = opts.some(([val]) => val === v.aln.win) ? v.aln.win : 'view';
  }
  $('alnPop').addEventListener('toggle', () => { if ($('alnPop').open) fillAlnWindowOptions(); });
  $('apOn').onchange = () => { V().aln.on = $('apOn').checked; if (V().aln.on && V().layout !== 'rect') toast('The alignment window is shown in the rectangular layout.'); markDirty(); renderTree({ keepScroll: true }); };
  $('apWin').onchange = () => { V().aln.win = $('apWin').value; V().aln.on = true; markDirty(); renderTree({ keepScroll: true }); };
  $('apWidth').onchange = () => { V().aln.width = Math.max(10, Math.min(200, +$('apWidth').value || 40)); markDirty(); renderTree({ keepScroll: true }); };
  document.addEventListener('click', (e) => { for (const d of document.querySelectorAll('details.pop[open]')) if (!d.contains(e.target)) d.open = false; });

  // ---- zoom, pan and the overview map ----
  function applyZoom(center) {
    const svg = $('treeBox').querySelector('svg'); if (!svg || !drawn) return;
    const box = $('treeBox');
    const cx = center ? (box.scrollLeft + box.clientWidth / 2) / Math.max(1, box.scrollWidth) : null, cy = center ? (box.scrollTop + box.clientHeight / 2) / Math.max(1, box.scrollHeight) : null;
    svg.style.width = (drawn.res.width * zoom) + 'px'; svg.style.height = (drawn.res.height * zoom) + 'px';
    if (center) { box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2; }
  }
  function setZoom(z, center = true) { zoom = Math.max(0.3, Math.min(8, z)); applyZoom(center); updateMinimap(); }
  $('zIn').onclick = () => setZoom(zoom * 1.25);
  $('zOut').onclick = () => setZoom(zoom / 1.25);
  $('zFit').onclick = () => {
    const box = $('treeBox'); if (!drawn) return;
    setZoom(Math.min(1, (box.clientWidth - 4) / drawn.res.width, (box.clientHeight - 4) / drawn.res.height) || 1, false);
    box.scrollLeft = 0; box.scrollTop = 0; updateMinimap();
  };
  $('treeBox').addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const box = $('treeBox'), r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const fx = (box.scrollLeft + mx) / zoom, fy = (box.scrollTop + my) / zoom;
    zoom = Math.max(0.3, Math.min(8, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    applyZoom(false);
    box.scrollLeft = fx * zoom - mx; box.scrollTop = fy * zoom - my;
    updateMinimap();
  }, { passive: false });
  let pan = null, panMoved = false;
  $('treeBox').addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('.hit, .hit2, .br, text.tip')) return;
    const box = $('treeBox');
    if (box.scrollWidth <= box.clientWidth + 2 && box.scrollHeight <= box.clientHeight + 2) return;
    pan = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop, moved: false };
    box.classList.add('grab'); e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!pan) return;
    if (Math.abs(e.clientX - pan.x) + Math.abs(e.clientY - pan.y) < 4 && !pan.moved) return;
    const box = $('treeBox'); box.scrollLeft = pan.l - (e.clientX - pan.x); box.scrollTop = pan.t - (e.clientY - pan.y); pan.moved = true;
  });
  window.addEventListener('mouseup', () => { if (pan) { panMoved = pan.moved; pan = null; $('treeBox').classList.remove('grab'); } });
  function updateMinimap(rebuild) {
    const mm = $('minimap'), box = $('treeBox'), svg = box.querySelector('svg');
    if (!svg || !drawn) { mm.hidden = true; return; }
    const big = box.scrollWidth > box.clientWidth + 4 || box.scrollHeight > box.clientHeight + 4;
    if (!big || drawn.index.length > 3000) { mm.hidden = true; return; }
    if (rebuild || !$('mmSvg').firstChild) $('mmSvg').innerHTML = drawn.res.svg;
    mm.hidden = false;
    const W = mm.clientWidth, s = W / box.scrollWidth, H = box.scrollHeight * s;
    const maxH = 170, k = H > maxH ? maxH / H : 1;
    mm.style.width = (W * k > 60 ? 150 * k : 60) + 'px';
    const s2 = mm.clientWidth / box.scrollWidth;
    const v = $('mmView');
    v.style.left = (box.scrollLeft * s2) + 'px'; v.style.top = (box.scrollTop * s2) + 'px';
    v.style.width = (box.clientWidth * s2) + 'px'; v.style.height = (box.clientHeight * s2) + 'px';
  }
  $('treeBox').addEventListener('scroll', () => updateMinimap());
  function mmJump(e) {
    const mm = $('minimap'), box = $('treeBox'), r = mm.getBoundingClientRect(), s2 = mm.clientWidth / box.scrollWidth;
    box.scrollLeft = (e.clientX - r.left) / s2 - box.clientWidth / 2; box.scrollTop = (e.clientY - r.top) / s2 - box.clientHeight / 2;
  }
  let mmDrag = false;
  $('minimap').addEventListener('mousedown', (e) => { mmDrag = true; mmJump(e); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (mmDrag) mmJump(e); });
  window.addEventListener('mouseup', () => { mmDrag = false; });

  // ---- hovering: trace a name to the root and show details ----
  let hoverNode = null;
  function showPath(node) {
    const svg = $('treeBox').querySelector('svg'); if (!svg) return;
    const old = svg.querySelector('.pathhl'); if (old) old.remove();
    if (!node || !drawn) return;
    const d = drawn.res.pathToRoot(node); if (!d) return;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d); p.setAttribute('class', 'pathhl'); p.setAttribute('stroke-width', String((V().style === 'publication' ? 1.2 : 2.2) + 1.6));
    if (V().style === 'dark') p.style.stroke = '#7fb6f0';
    svg.appendChild(p);
  }
  function asrTip(node, run) {
    const get = asrFor(run), rec = get && get(node); if (!rec) return '';
    return `<div>Ancestral ${esc(run.asr.label)}: ` + rec.map((x, i) => (x ? `<b>${esc(x[0])}</b> ${x[1].toFixed(2)}${x[1] < 0.95 ? ` <span class="muted">(${esc(x[2])} ${x[3].toFixed(2)})</span>` : ''}` : '–') + (i < rec.length - 1 ? ' · ' : '')).join('') + '</div>';
  }
  function supportText(node, sv) {             // both values when IQ-TREE computed SH-aLRT and UFBoot
    const raw = node.support != null ? String(node.support) : '';
    if (raw.includes('/')) { const p = raw.split('/'); return `SH-aLRT ${esc(p[0])} · UFBoot ${esc(p[p.length - 1])}`; }
    return sv != null ? 'support ' + (Math.round(sv * 10) / 10) : '';
  }
  function showTreeTip(node, e) {
    const run = drawn.run, n = orig(node), tip = $('treeTip');
    const scale = TreeKit.supportScale(drawn.disp), sv = TreeKit.supportValue(node, scale);
    const bl = node.len != null && node !== drawn.disp ? 'branch length ' + (+node.len).toPrecision(3) : '';
    let html;
    if (!node.children.length) {
      if (drawn.metaRows === undefined) drawn.metaRows = metaRows(run);
      const sq = seqOfLeaf(n), rows = drawn.metaRows, grp = rows && P.meta && rows.get(n.name) ? rows.get(n.name)[P.meta.col] : '';
      const L = sq ? sq.seq.replace(/[-.]/g, '').length + (isDNA() ? ' bp' : ' aa') : '';
      html = `<b>${esc(displayName(n, run))}</b>` + (sq && sq.desc ? `<div class="muted">${esc(sq.desc.length > 110 ? sq.desc.slice(0, 110) + '…' : sq.desc)}</div>` : '') +
        `<div>${[L, grp ? esc(grp) : '', bl].filter(Boolean).join(' · ')}</div>`;
    } else {
      const k = TreeKit.leafCount(node);
      html = `<b>${esc(n.cladeLabel || (node.collapsed ? 'Collapsed clade' : node === drawn.disp ? 'Root' : 'Clade'))}</b> <span class="muted">${k} sequences</span>` +
        `<div>${[supportText(node, sv), bl].filter(Boolean).join(' · ')}</div>` + asrTip(node, run) + `<div class="muted">Click for options</div>`;
    }
    tip.innerHTML = html; tip.hidden = false;
    const wrap = $('treeWrap').getBoundingClientRect();
    let x = e.clientX - wrap.left + 16, y = e.clientY - wrap.top + 16;
    if (x + tip.offsetWidth > wrap.width - 6) x = e.clientX - wrap.left - tip.offsetWidth - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  $('treeBox').addEventListener('mousemove', (e) => {
    if (pan || !drawn) return;
    const t = e.target.closest('[data-k]'), node = t ? drawn.index[+t.dataset.k] : null;
    if (node !== hoverNode) { hoverNode = node; showPath(node && (!node.children.length || node.collapsed || !t.classList.contains('row')) ? node : null); }
    if (node && menu.hidden) showTreeTip(node, e); else $('treeTip').hidden = true;
  });
  $('treeBox').addEventListener('mouseleave', () => { hoverNode = null; showPath(null); $('treeTip').hidden = true; });

  // ---- animations: grow from the root after a run; slide after edits ----
  function growAnimation() {
    if (reducedMotion()) return;
    const svg = $('treeBox').querySelector('svg'); if (!svg) return;
    const paths = svg.querySelectorAll('path.br, path.vc');
    if (!paths.length || paths.length > 4000) return;
    for (const p of paths) {
      const L = p.getTotalLength(); if (!L) continue;
      p.style.strokeDasharray = L + ' ' + L;
      p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 420, delay: (+p.dataset.d || 0) * 650, easing: 'ease-out', fill: 'backwards' });
    }
    for (const el of svg.querySelectorAll('text, circle.sup, .band, .cell, .lead, .brk, .brkl, .brkline, .hit2'))
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 600, fill: 'backwards' });
  }
  function labelPositions() {
    const m = new Map(); if (!drawn) return m;
    for (const el of $('treeBox').querySelectorAll('text.tip')) { const n = orig(drawn.index[+el.dataset.k]); if (n) m.set(n, el.getBoundingClientRect()); }
    return m;
  }
  function slideAnimation(before) {
    if (reducedMotion() || !before.size) return;
    const svg = $('treeBox').querySelector('svg'), els = svg.querySelectorAll('text.tip');
    if (els.length > 800) return;
    const k = drawn.res.width / Math.max(1, svg.getBoundingClientRect().width);     // screen px → drawing units
    for (const el of els) {
      const n = orig(drawn.index[+el.dataset.k]), b = before.get(n);
      if (!b) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); continue; }
      const r = el.getBoundingClientRect(), dx = (b.left - r.left) * k, dy = (b.top - r.top) * k;
      if (Math.abs(dx) + Math.abs(dy) < 0.5) continue;
      if (V().layout === 'rect') el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      else el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 380 });
    }
    for (const p of svg.querySelectorAll('path.br, path.vc, .band, .cell')) p.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 380 });
  }

  // clicks on the tree: a small menu with the options for that branch, node or name
  const menu = $('menu');
  function closeMenu() { menu.hidden = true; }
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  $('treeBox').addEventListener('click', (e) => {
    if (panMoved) { panMoved = false; return; }
    const t = e.target.closest('[data-k]'); if (!t || !drawn) return;
    const shown = drawn.index[+t.dataset.k], node = orig(shown); if (!node) return;
    e.stopPropagation(); $('treeTip').hidden = true;
    const run = drawn.run, isTip = !node.children.length;
    const isBranch = t.classList.contains('br');
    const k = TreeKit.leafCount(node);
    const title = isTip ? displayName(node, run) : (isBranch ? `Branch above a clade of ${k}` : `Clade of ${k} sequences`) +
      (node.support != null ? ` · support ${node.support}` : '');
    const items = [];
    const isRoot = node === run.tree;
    if (!isRoot) items.push([isTip ? 'Root on this sequence (outgroup)' : 'Root on this branch', () => edit((r) => TreeKit.reroot(r.tree, node, null))]);
    if (!isTip) {
      items.push([node.collapsed ? 'Expand clade' : 'Collapse clade', () => edit(() => { node.collapsed = !node.collapsed; })]);
      items.push(['Swap branches', () => edit(() => { node.children.reverse(); })]);
      if (isRoot) items.push(['Name the root…', () => { const v = prompt('Name shown under the root of the half-circle layout (for example Bacteria):', run.rootName || ''); if (v !== null) edit((r) => { r.rootName = v.trim() || undefined; delete r.autoRoot; }); }]);
      else items.push(['Name this clade…', () => { const v = prompt('Clade name (shown as a bracket, or on the triangle when collapsed):', node.cladeLabel || ''); if (v !== null) edit(() => { node.cladeLabel = v.trim() || undefined; delete node.autoLabel; }); }]);
    }
    const sw = () => `<div class="sw">${PALETTE.map((c) => `<i style="background:${c}" data-c="${c}" title="${c}"></i>`).join('')}</div>`;
    menu.innerHTML = `<div class="ttl">${esc(title)}</div>` + items.map((it, i) => `<button data-i="${i}">${esc(it[0])}</button>`).join('') +
      `<div class="small muted" style="padding:4px 8px 0">${isTip ? 'Colour this name' : 'Colour this clade (shaded band)'}</div>${sw()}` +
      `<button data-i="clear">Remove colour</button>`;
    menu.onclick = (ev) => {
      const b = ev.target.closest('[data-i]'), c = ev.target.closest('[data-c]');
      if (c) { edit(() => { if (isTip) node.labelColor = c.dataset.c; else node.color = c.dataset.c; }); closeMenu(); }
      else if (b) { if (b.dataset.i === 'clear') edit(() => { delete node.labelColor; delete node.color; }); else items[+b.dataset.i][1](); closeMenu(); }
    };
    menu.hidden = false;
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    menu.style.left = Math.min(e.clientX + 8, window.innerWidth - mw - 8) + 'px';
    menu.style.top = Math.min(e.clientY + 8, window.innerHeight - mh - 8) + 'px';
  });

  // ===================== 7b. ancestral residues (IQ-TREE ancestral state reconstruction) =====================
  // Nodes are matched between trees by the three groups of tips around them, so a result survives re-rooting.
  function leafHash(name) {
    let h1 = 2166136261 >>> 0, h2 = 0x9747b28c >>> 0;
    for (let i = 0; i < name.length; i++) { const c = name.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0; h2 = (h2 ^ (h2 >>> 13)) >>> 0; }
    return [h1, h2];
  }
  function nodeKeys(tree) {
    const hv = new Map(); let total = [0, 0];
    (function f(n) {
      if (!n.children.length) { const h = leafHash(String(n.name)); hv.set(n, h); total = [(total[0] ^ h[0]) >>> 0, (total[1] ^ h[1]) >>> 0]; return h; }
      let a = [0, 0]; for (const c of n.children) { const h = f(c); a = [(a[0] ^ h[0]) >>> 0, (a[1] ^ h[1]) >>> 0]; }
      hv.set(n, a); return a;
    })(tree);
    const fmt = (h) => h[0].toString(36) + '.' + h[1].toString(36), keys = new Map();
    for (const n of TreeKit.allNodes(tree)) {
      if (!n.children.length) continue;
      const parts = n.children.map((c) => fmt(hv.get(c))), h = hv.get(n), rest = [(total[0] ^ h[0]) >>> 0, (total[1] ^ h[1]) >>> 0];
      if (rest[0] || rest[1]) parts.push(fmt(rest));
      keys.set(n, parts.sort().join('|'));
    }
    return keys;
  }
  const plainNewick = (t) => { const f = (n) => (n.children.length ? '(' + n.children.map(f).join(',') + ')' : n.name) + (n === t ? '' : ':' + (+n.len || 0)); return f(t) + ';'; };
  function asrModel(run, dna) {
    const m = String(run.model || '');
    if (run.method === 'iqtree' && m && !/^MFP/.test(m)) return m;
    if (run.method === 'fasttree') return dna ? (/^GTR/.test(m) ? 'GTR+F' : 'JC') + (/\+G/.test(m) ? '+G4' : '') : ((m.match(/^(LG|WAG|JTT)/) || [, 'LG'])[1]) + (/\+G/.test(m) ? '+G4' : '');
    return dna ? 'GTR+F+G4' : 'LG+G4';
  }
  function asrPositions() {                      // alignment columns (0-based) for the chosen motif or typed positions
    const a = P.alignment, where = $('asrWhere').value;
    if (where.startsWith('motif:')) {
      const pat = P.motifs[+where.slice(6)] && P.motifs[+where.slice(6)].pattern; if (!pat) return { error: 'Choose a motif.' };
      const r = AlnKit.findMotif(a.rows, pat, a.seqType === 'dna');
      if (!r.count) return { error: `${pat} is not found in the alignment.` };
      const cols = [];
      for (let c = r.col0; c <= r.col1; c++) { const gaps = a.rows.filter((row) => /[-.]/.test(row[c])).length; if (gaps <= a.rows.length / 2) cols.push(c); }
      return { cols, label: `${pat} (columns ${r.col0 + 1}–${r.col1 + 1})` };
    }
    const txt = $('asrCols').value.trim(); if (!txt) return { error: 'Type the positions, for example 785-788.' };
    const ref = P.alnView.ref && a.ids.includes(P.alnView.ref) ? AlnKit.refNumbers(a.rows[a.ids.indexOf(P.alnView.ref)]) : null;
    const nums = [];
    for (const part of txt.split(/[,\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) return { error: `"${part}" is not a position or a range.` };
      for (let x = +m[1]; x <= +(m[2] || m[1]); x++) nums.push(x);
    }
    const cols = nums.map((x) => (ref ? ref.indexOf(x) : x - 1)).filter((c) => c >= 0 && c < a.rows[0].length);
    if (!cols.length) return { error: 'None of these positions is in the alignment.' };
    return { cols: [...new Set(cols)].sort((x, y) => x - y).slice(0, 40), label: ref ? `positions ${txt} of ${nameOf(P.alnView.ref)}` : `columns ${txt}` };
  }
  function fillAsrPop() {
    const run = currentRun(), a = P.alignment;
    const motifs = (P.motifs || []).map((m, i) => `<option value="motif:${i}">Motif ${esc(m.pattern)}</option>`).join('');
    const cur = $('asrWhere').value;
    $('asrWhere').innerHTML = motifs + '<option value="cols">Positions I type</option>';
    if ([...$('asrWhere').options].some((o) => o.value === cur)) $('asrWhere').value = cur;
    $('asrColsRow').hidden = $('asrWhere').value !== 'cols';
    $('asrColsLabel').textContent = a && P.alnView.ref && a.ids.includes(P.alnView.ref) ? `Positions in ${nameOf(P.alnView.ref)}` : 'Alignment columns';
    const why = !run ? 'Build a tree first.' : run.imported ? 'Not available for imported trees (they have no alignment).' : !a ? 'Needs the alignment.' : '';
    $('asrRun').disabled = !!why;
    $('asrStatus').textContent = why || (run.asr ? `Done for ${run.asr.label} (${run.asr.model}).` : '');
    $('asrResRow').hidden = !(run && run.asr);
    if (run && run.asr) { $('asrShow').checked = run.asr.show !== false; $('asrMode').value = run.asr.mode || 'changes'; $('asrMode').disabled = !$('asrShow').checked; }
  }
  $('asrPop').addEventListener('toggle', () => { if ($('asrPop').open) fillAsrPop(); });
  $('asrWhere').onchange = () => { $('asrColsRow').hidden = $('asrWhere').value !== 'cols'; };
  $('asrRun').onclick = quick('the ancestral reconstruction', async () => {
    const run = currentRun(), a = P.alignment; if (!run || !a || run.imported) return;
    const pos = asrPositions(); if (pos.error) { $('asrStatus').textContent = pos.error; return; }
    const inTree = new Set(TreeKit.leaves(run.tree).map((l) => l.name));
    if (![...inTree].every((id) => a.ids.includes(id))) { $('asrStatus').textContent = 'The alignment has changed since this tree was built; build the tree again first.'; return; }
    if (engines.iqtree.busy) { $('asrStatus').textContent = 'IQ-TREE is busy; try again when the current run has finished.'; return; }
    const dna = a.seqType === 'dna', model = asrModel(run, dna);
    const fasta = a.ids.map((id, i) => (inTree.has(id) ? '>' + id + '\n' + a.rows[i].replace(/[^A-Za-z*?-]/g, '-') + '\n' : '')).join('');
    $('asrRun').disabled = true; $('asrStatus').textContent = `Reconstructing with ${model}…`;
    try {
      const r = await engines.iqtree.run({ alignment: fasta, files: { 'fixed.tree': plainNewick(run.tree) }, args: ['-te', '/work/fixed.tree', '-m', model, '--ancestral', '--seed', '1', '-redo'], stateSites: pos.cols.map((c) => c + 1) },
        { onProgress: (t) => { $('asrStatus').textContent = t.slice(0, 60); } });
      if (!r.files.state || !r.files.treefile) throw new Error('IQ-TREE gave no ancestral states');
      const lines = r.files.state.split('\n').filter((l) => l && l[0] !== '#');
      const head = lines.shift().split('\t'), letters = head.slice(3).map((h) => h.replace(/^p_/, ''));
      const byNode = new Map();
      for (const l of lines) {
        const c = l.split('\t'), probs = c.slice(3).map(Number), ord = probs.map((p, i) => [p, i]).sort((x, y) => y[0] - x[0]);
        if (!byNode.has(c[0])) byNode.set(c[0], new Map());
        byNode.get(c[0]).set(+c[1], [letters[ord[0][1]], +ord[0][0].toFixed(3), letters[ord[1][1]], +ord[1][0].toFixed(3)]);
      }
      const iq = TreeKit.parseNewick(r.files.treefile), byKey = {};
      for (const [n, key] of nodeKeys(iq)) {
        const nm = String(n === iq ? iq.rootLabel || '' : n.support || ''), sites = byNode.get(nm);
        if (sites) byKey[key] = pos.cols.map((c) => sites.get(c + 1) || null);
      }
      run.asr = { cols: pos.cols, label: pos.label, model, date: new Date().toISOString(), byKey, show: true, mode: $('asrMode').value || 'changes' };
      markDirty(); renderTree({ keepScroll: true }); fillAsrPop();
      $('asrStatus').textContent = `Done: ${Object.keys(byKey).length} inner nodes, ${pos.cols.length} position${pos.cols.length > 1 ? 's' : ''} (${fmtTime(r.ms / 1000)}).`;
    } catch (e) { $('asrStatus').textContent = 'Could not reconstruct: ' + e.message; }
    finally { $('asrRun').disabled = false; }
  });
  $('asrShow').onchange = () => { const run = currentRun(); if (run && run.asr) { run.asr.show = $('asrShow').checked; $('asrMode').disabled = !run.asr.show; markDirty(); renderTree({ keepScroll: true }); } };
  $('asrMode').onchange = () => { const run = currentRun(); if (run && run.asr) { run.asr.mode = $('asrMode').value; markDirty(); renderTree({ keepScroll: true }); } };
  $('asrClear').onclick = () => { const run = currentRun(); if (run && run.asr) { delete run.asr; markDirty(); renderTree({ keepScroll: true }); fillAsrPop(); } };
  const ASR_COLS = { light: ['#1d1d1b', '#B35C00', '#C62828'], dark: ['#ecebe6', '#F2B661', '#FF8A80'] };
  const asrColor = (p, dark) => ASR_COLS[dark ? 'dark' : 'light'][p >= 0.95 ? 0 : p >= 0.7 ? 1 : 2];
  function asrFor(run) {                         // node -> list of [residue, p, second residue, p] for the displayed tree
    if (!run || !run.asr || run.asr.show === false) return null;
    const keys = nodeKeys(run.tree);
    return (n) => { const k = keys.get(orig(n)); return k ? run.asr.byKey[k] || null : null; };
  }
  function asrOptions(run) {
    const get = asrFor(run); if (!get) return {};
    const dark = V().style === 'dark', c = ASR_COLS[dark ? 'dark' : 'light'], changes = run.asr.mode !== 'all';
    const word = (rec) => rec.map((x) => (x ? x[0] : '·')).join('');
    return {
      nodeText: (n, parent) => {                 // parent given: label only where the residues differ from the node before
        const rec = get(n); if (!rec) return null;
        if (changes && parent) { const pr = get(parent); if (pr && word(pr) === word(rec)) return null; }
        return { text: rec.map((x) => (x ? x[0] : '·')).join(''), color: asrColor(Math.min(...rec.map((x) => (x ? x[1] : 0))), dark) }; },
      extraLegend: [{ title: changes ? 'Ancestral residues, shown where they change' : 'Ancestral residues', items: [{ label: 'probability ≥ 0.95', color: c[0] }, { label: '0.70 – 0.95', color: c[1] }, { label: 'below 0.70', color: c[2] }] }],
    };
  }
  $('asrCsv').onclick = () => {
    const run = currentRun(); if (!run || !run.asr) return;
    const keys = nodeKeys(run.tree), rows = [['node', 'tips in clade', 'first tip', 'last tip', ...run.asr.cols.flatMap((c) => [`col ${c + 1} residue`, `col ${c + 1} probability`, `col ${c + 1} second`, `col ${c + 1} second probability`])]];
    let i = 0;
    for (const n of TreeKit.allNodes(run.tree)) {
      const rec = n.children.length && run.asr.byKey[keys.get(n)]; if (!rec) continue;
      const lv = TreeKit.leaves(n);
      rows.push([++i, lv.length, displayName(lv[0], run), displayName(lv[lv.length - 1], run), ...rec.flatMap((x) => (x ? x : ['', '', '', '']))]);
    }
    const csv = rows.map((r) => r.map((x) => (/[",\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : x)).join(',')).join('\n');
    download(fileSafe(P.name) + '_ancestral_residues.csv', csv + '\n', 'text/csv');
  };

  // ===================== 8. groups table: one colour per group everywhere =====================
  function parseTable(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim());
    if (!lines.length) return null;
    const delim = (lines[0].match(/\t/g) || []).length >= (lines[0].match(/,/g) || []).length ? '\t' : (lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',');
    const split = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === delim && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
    const rows = lines.map(split);
    return { headers: rows[0], rows: rows.slice(1) };
  }
  async function loadMetaFile(f) {
    const t = parseTable(await f.text());
    if (!t || t.headers.length < 2) { toast('The table needs at least two columns: sequence name, then a group.'); return; }
    P.meta = { headers: t.headers, rows: t.rows, col: 1 };
    metaCache.key = null;
    markDirty(); fillMetaControls(); renderSeqs(); renderTree();
    if (P.alignment && !$('tab-aln').hidden) drawDetail();
    const run = currentRun(), m = run && metaColouring(run);
    const nSeq = P.seqs.filter((s) => groupOfSeq(s)).length;
    toast(m ? `Matched ${m.matched} of ${TreeKit.leaves(run.tree).length} sequences.` : `Matched ${nSeq} of ${P.seqs.length} sequences.`);
  }
  $('vMeta').onclick = () => $('metaFile').click();
  $('seqMeta').onclick = () => $('metaFile').click();
  $('metaFile').onchange = quick('reading the groups table', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await loadMetaFile(f); });
  function fillMetaControls() {
    const m = P.meta;
    for (const [wrap, sel] of [['metaColWrap', 'metaCol'], ['seqMetaWrap', 'seqMetaCol']]) {
      $(wrap).hidden = !m;
      if (m) { $(sel).innerHTML = m.headers.slice(1).map((h, i) => `<option value="${i + 1}">${esc(h)}</option>`).join(''); $(sel).value = m.col; }
    }
    $('vMetaClear').hidden = !m; $('metaNamesWrap').hidden = !m; $('vCladeGroups').hidden = !m;
  }
  const metaColChanged = (sel) => () => { P.meta.col = +$(sel).value; metaCache.key = null; markDirty(); fillMetaControls(); renderSeqs(); renderTree({ keepScroll: true }); if (P.alignment && !$('tab-aln').hidden) drawDetail(); };
  $('metaCol').onchange = metaColChanged('metaCol');
  $('seqMetaCol').onchange = metaColChanged('seqMetaCol');
  $('vMetaClear').onclick = () => { P.meta = null; metaCache.key = null; markDirty(); fillMetaControls(); renderSeqs(); renderTree({ keepScroll: true }); };
  // a table row matches a sequence by its name, the original FASTA name or description, an accession or the internal id
  function matchRow(keyRows, name, hay) {
    const nm = name.toLowerCase();
    return keyRows.find((r) => r[0].toLowerCase() === nm) || keyRows.find((r) => r[0].length >= 4 && hay.includes(r[0].toLowerCase())) || null;
  }
  // value -> colour for one table column, in the order the values first appear in the table
  function valueColors(col) {
    const vals = [...new Set(P.meta.rows.filter((r) => r[0]).map((r) => r[col]).filter((v) => v != null && v !== ''))];
    const cs = groupColors(vals.length);
    return new Map(vals.map((v, i) => [v, cs[i] || OTHER]));
  }
  const metaCache = { key: null, seq: new Map() };
  function groupOfSeq(s) {                     // { value, color } of a sequence for the chosen column, or null
    if (!P.meta) return null;
    const key = P.meta.rows.length + '|' + P.meta.col + '|' + P.seqs.length + '|' + (V().palette || 'cb') + '|' + P.meta.headers.length;
    if (metaCache.key !== key) { metaCache.key = key; metaCache.seq = new Map(); metaCache.colors = valueColors(P.meta.col); }
    if (!metaCache.seq.has(s.id + '|' + s.name)) {
      const row = matchRow(P.meta.rows.filter((r) => r[0]), s.name, [s.name, s.desc || '', s.id].join(' ').toLowerCase());
      const v = row && row[P.meta.col];
      metaCache.seq.set(s.id + '|' + s.name, v ? { value: v, color: metaCache.colors.get(v) || OTHER } : null);
    }
    return metaCache.seq.get(s.id + '|' + s.name);
  }
  function metaRows(run) {                      // leaf name -> table row
    if (!P.meta) return null;
    const keyRows = P.meta.rows.filter((r) => r[0]), out = new Map();
    for (const leaf of TreeKit.leaves(run.tree)) {
      const s = P.seqs.find((x) => x.id === leaf.name);
      const row = matchRow(keyRows, displayName(leaf, run), [displayName(leaf, run), s ? s.desc : '', leaf.name].join(' ').toLowerCase());
      if (row) out.set(leaf.name, row);
    }
    return out;
  }
  // switch palette: group colours, and clade colours that came from groups, follow the new palette
  function usePalette() {
    curPaletteId = PALETTES[V().palette] ? V().palette : 'cb';
    PALETTE = PALETTES[curPaletteId].ramp ? groupColors(8) : PALETTES[curPaletteId].colors;
    metaCache.key = null;
    showPaletteStrip();
    if (!P.meta) return;
    for (const run of P.runs) for (const n of TreeKit.allNodes(run.tree)) if (n.grp) { const c = valueColors(n.grp.col).get(n.grp.value); if (c) n.color = c; }
  }
  // colour every largest clade whose sequences all share one group; name the biggest clade of each group
  function colourCladesByGroup(quiet) {
    const run = currentRun(); if (!run || !P.meta) return;
    const col = P.meta.col, rows = metaRows(run), colors = valueColors(col);
    const valOf = (leaf) => { const r = rows.get(leaf.name); return r && r[col] ? r[col] : null; };
    let made = 0;
    edit((r) => {
      for (const n of TreeKit.allNodes(r.tree)) { if (n.grp) { delete n.color; delete n.grp; } if (n.autoLabel) { delete n.cladeLabel; delete n.autoLabel; } }
      if (r.autoRoot) { delete r.rootName; delete r.autoRoot; }
      const pure = new Map();                            // node -> its single group value (or null)
      (function walk(n) {
        if (!n.children.length) { pure.set(n, valOf(n)); return; }
        n.children.forEach(walk);
        const vs = n.children.map((c) => pure.get(c));
        pure.set(n, vs.every((v) => v && v === vs[0]) ? vs[0] : null);
      })(r.tree);
      const best = new Map();                            // group value -> its largest clade
      (function mark(n, inside) {
        const v = pure.get(n);
        if (v && !inside && n.children.length && n !== r.tree) {
          n.color = colors.get(v) || OTHER; n.grp = { col, value: v }; made++;
          const k = TreeKit.leafCount(n);
          if (!best.has(v) || TreeKit.leafCount(best.get(v)) < k) best.set(v, n);
        }
        n.children.forEach((c) => mark(c, inside || (!!v && n !== r.tree)));
      })(r.tree, false);
      for (const [v, n] of best) if (!n.cladeLabel) { n.cladeLabel = v; n.autoLabel = true; }
      // a name for the root when every sequence shares a higher group (for example the domain Bacteria)
      const common = P.meta.headers.map((h, i) => i).filter((i) => i > 0).reverse().map((i) => {
        const vs = TreeKit.leaves(r.tree).map((l) => { const x = rows.get(l.name); return x ? x[i] : null; });
        return vs.length && vs.every((x) => x && x === vs[0]) ? vs[0] : null;
      }).find((x) => x && !/^\d/.test(x));
      if (common && !r.rootName) { r.rootName = common; r.autoRoot = true; }
    });
    if (!quiet) toast(made ? `Coloured ${made} clade${made === 1 ? '' : 's'} by ${P.meta.headers[col]}.` : `No clade has two or more sequences from the same ${P.meta.headers[col]}.`);
  }
  function metaColouring(run, col) {
    const m = P.meta; if (!m) return null;
    col = col || m.col;
    const rows = metaRows(run), colors = valueColors(col), valueOf = new Map();
    for (const [name, row] of rows) if (row[col]) valueOf.set(name, row[col]);
    const used = new Set(valueOf.values());
    const legend = [...colors].filter(([v]) => used.has(v)).map(([v, c]) => ({ label: v, color: c }));
    const nOther = legend.filter((x) => x.color === OTHER).length;
    return { matched: valueOf.size, title: m.headers[col], colorOf: (leaf) => colors.get(valueOf.get(leaf.name)) || null,
      legend: nOther > 1 ? [...legend.filter((x) => x.color !== OTHER), { label: `other (${nOther} groups)`, color: OTHER }] : legend };
  }

  // ===================== 9. export, figures and saved styles =====================
  // Exports are drawn again without the interactive parts, so they look exactly like the view.
  function exportRender(extra = {}) {
    const run = currentRun(); if (!run) return null;
    const width = drawn && drawn.res ? drawn.res.width : 900;
    return TreeKit.render(viewTree(run), Object.assign(treeOptions(run, true), { width, interactive: false }, extra));
  }
  const xmlHead = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const exportBase = () => { const r = currentRun(); return fileSafe(P.name) + '_' + (r ? fileSafe(r.label) + '_' + r.id : 'tree'); };
  $('exSVG').onclick = () => { const r = exportRender(); if (r) download(exportBase() + '.svg', xmlHead + r.svg, 'image/svg+xml'); };
  function svgToPng(svg, pxW, pxH, filename, bg) {
    const img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = Math.round(pxW); cv.height = Math.round(pxH);
      const g = cv.getContext('2d'); g.fillStyle = bg || '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob((b) => download(filename, b), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not make the PNG.'); };
    img.src = url;
  }
  $('exPNG').onclick = () => { const r = exportRender(); if (r) svgToPng(r.svg, r.width * 3, r.height * 3, exportBase() + '.png', r.theme.bg); };
  function exportNewick(run) {
    const nwk = TreeKit.toNewick(run.tree, (leaf) => displayName(leaf, run));
    download(fileSafe(P.name) + '_' + fileSafe(run.label) + '_' + run.id + '.nwk', nwk + '\n');
  }
  $('exNewick').onclick = () => { const r = currentRun(); if (r) exportNewick(r); };
  function printSVG(svg, title, page) {
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(fr);
    const d = fr.contentDocument;
    d.open(); d.write(`<!DOCTYPE html><html><head><title>${esc(title)}</title><style>@page{${page || 'margin:12mm'}}html,body{margin:0}svg{display:block;${page ? '' : 'width:100%;height:auto'}}</style></head><body>${svg}</body></html>`); d.close();
    setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 2000); }, 300);
  }
  $('exPDF').onclick = () => { const r = exportRender(); if (r) printSVG(r.svg, exportBase()); };

  // ---- figure mode: journal sizes, one font, title, legend, scale bar ----
  function figureSettings() {
    const mm = $('figWidth').value === 'custom' ? Math.max(30, Math.min(600, +$('figCustom').value || 150)) : +$('figWidth').value;
    return { mm, pt: Math.max(4, Math.min(16, +$('figSize').value || 7)), font: $('figFont').value, title: $('figTitle').value.trim(), legend: $('figLegend').checked, scale: $('figScale').checked };
  }
  function figureSVG() {
    const f = figureSettings();
    const unitsW = f.mm / 25.4 * 72;                    // drawing units are points, so text sizes are in pt
    const r = exportRender({ width: unitsW, fontSize: f.pt, fontFamily: f.font, title: f.title, scaleBar: f.scale, showLegend: f.legend, minWidth: 60 });
    if (!r) return null;
    const wmm = r.width / 72 * 25.4, hmm = r.height / 72 * 25.4;
    const svg = r.svg.replace(/width="(\d+)" height="(\d+)"/, `width="${wmm.toFixed(1)}mm" height="${hmm.toFixed(1)}mm"`);
    return { svg, wmm, hmm, r, f };
  }
  function updateFigure() {
    const fig = figureSVG(); if (!fig) return;
    $('figPrev').innerHTML = fig.svg;
    $('figInfo').textContent = `${fig.wmm.toFixed(0)} × ${fig.hmm.toFixed(0)} mm · text ${fig.f.pt} pt` + (fig.wmm > fig.f.mm + 1 ? ' · wider than chosen, to fit the names, columns and legend (use a wider size, smaller text, or fewer columns)' : '');
  }
  $('exFigure').onclick = () => { if (!currentRun()) return; $('figCustomWrap').hidden = $('figWidth').value !== 'custom'; updateFigure(); $('figDlg').showModal(); };
  $('figClose').onclick = () => $('figDlg').close();
  for (const id of ['figTitle', 'figWidth', 'figCustom', 'figFont', 'figSize', 'figLegend', 'figScale']) $(id).addEventListener(id === 'figTitle' ? 'input' : 'change', () => { $('figCustomWrap').hidden = $('figWidth').value !== 'custom'; updateFigure(); });
  const figName = (ext) => exportBase() + '_figure.' + ext;
  $('figSVG').onclick = () => { const f = figureSVG(); if (f) download(figName('svg'), xmlHead + f.svg, 'image/svg+xml'); };
  $('figPDF').onclick = () => { const f = figureSVG(); if (f) printSVG(f.svg, exportBase() + '_figure', `size:${f.wmm.toFixed(1)}mm ${f.hmm.toFixed(1)}mm;margin:0`); };
  const figPNG = (dpi) => () => { const f = figureSVG(); if (f) svgToPng(f.svg, f.wmm / 25.4 * dpi, f.hmm / 25.4 * dpi, figName(dpi + 'dpi.png'), f.r.theme.bg); };
  $('figPNG3').onclick = figPNG(300); $('figPNG6').onclick = figPNG(600);

  // ---- saved styles: the look of a tree, reusable across trees and projects ----
  const STYLE_KEYS = ['layout', 'phylo', 'style', 'support', 'supMin', 'supMid', 'font', 'italic', 'align', 'nameColors', 'columns', 'contract', 'curved', 'cladeFill', 'names', 'palette'];
  const STYLES_KEY = APP.name + '-styles';
  function allStyles() {
    const map = new Map();
    for (const st of store.get(STYLES_KEY, [])) map.set(st.name, st);
    for (const st of P.styles || []) map.set(st.name, st);
    return [...map.values()].sort((x, y) => x.name.localeCompare(y.name));
  }
  function fillStyles(sel) {
    const list = allStyles();
    $('styleSel').innerHTML = '<option value="">Saved styles…</option>' + list.map((st) => `<option value="${esc(st.name)}">${esc(st.name)}</option>`).join('');
    $('styleSel').value = sel && list.some((x) => x.name === sel) ? sel : '';
    $('styleDel').disabled = !$('styleSel').value;
  }
  $('styleSave').onclick = () => {
    const name = (prompt('Name for this style (it is kept in this browser and in the project file):', '') || '').trim(); if (!name) return;
    const view = JSON.parse(JSON.stringify(Object.fromEntries(STYLE_KEYS.map((k) => [k, V()[k]]))));
    const st = { name, view, figure: figureSettings() };
    store.set(STYLES_KEY, [...store.get(STYLES_KEY, []).filter((x) => x.name !== name), st]);
    P.styles = [...(P.styles || []).filter((x) => x.name !== name), st]; markDirty();
    fillStyles(name); toast(`Style "${name}" saved.`);
  };
  $('styleSel').onchange = () => {
    const st = allStyles().find((x) => x.name === $('styleSel').value);
    $('styleDel').disabled = !st;
    if (!st) return;
    Object.assign(V(), JSON.parse(JSON.stringify(st.view)));
    usePalette();
    if (st.figure) { const f = st.figure; $('figWidth').value = [85, 120, 175].includes(f.mm) ? String(f.mm) : 'custom'; $('figCustom').value = f.mm; $('figSize').value = f.pt; $('figFont').value = f.font; $('figLegend').checked = f.legend; $('figScale').checked = f.scale; }
    markDirty(); renderTree({ animate: 'slide' }); toast(`Style "${st.name}" applied.`);
  };
  $('styleDel').onclick = () => {
    const name = $('styleSel').value; if (!name || !confirm(`Delete the saved style "${name}"?`)) return;
    store.set(STYLES_KEY, store.get(STYLES_KEY, []).filter((x) => x.name !== name));
    P.styles = (P.styles || []).filter((x) => x.name !== name); markDirty(); fillStyles();
  };

  // ===================== 10. sessions: several open at once (tabs), session files, autosave, installing =====================
  // A session is the whole project as JSON, gzip-compressed. It is saved either as a small .phylosense file, or as an .html
  // file that holds a complete copy of this page with the session inside: a double-click opens it in the browser, on any
  // computer, without installing anything. Older .treeproject.json files (and plain JSON sessions) open too.
  const SESSION_EXT = '.phylosense', SESSION_MIME = 'application/x-phylosense';
  const KINDS = {
    phylosense: { ext: SESSION_EXT, type: { description: APP.name + ' session', accept: { [SESSION_MIME]: [SESSION_EXT] } } },
    html: { ext: '.html', type: { description: APP.name + ' session that opens with a double-click', accept: { 'text/html': ['.html'] } } },
  };
  let fileHandle = null;                 // the session file opened or saved last, when the browser lets us save back to it
  let autosaved = false;                 // the latest changes are already in the browser's autosave
  function sessionObject(p = P) {
    return Object.assign({}, p, { format: 'phylosense-session', formatVersion: 2, savedAt: new Date().toISOString(), app: APP.name + ' ' + APP.version });
  }
  async function gzipText(text) {
    if (typeof CompressionStream !== 'function') return new Blob([text], { type: SESSION_MIME });
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Blob([await new Response(stream).arrayBuffer()], { type: SESSION_MIME });
  }
  async function gunzipText(bytes) {
    if (typeof DecompressionStream !== 'function') throw new Error('this browser cannot read compressed session files; use a current Edge, Chrome or Firefox');
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  function parseSession(text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('this is not a session file'); }
    if (obj.format !== 'phylosense-session' && obj.format !== 'phylo-tree-builder-project') throw new Error('this is not a session from this app');
    return obj;
  }
  const SESSION_TAG = /\x3cscript type="application\/x-phylosense-session"[^>]*>([A-Za-z0-9+\/=\s]*)\x3c\/script>\s*/;
  async function readSessionBlob(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) return parseSession(await gunzipText(buf));
    const text = new TextDecoder().decode(buf);
    if (/^\s*</.test(text)) {                     // a session that opens with a double-click (.html)
      const m = text.match(SESSION_TAG);
      if (!m || !m[1].trim()) throw new Error('this HTML file holds no ' + APP.name + ' session');
      return parseSession(await gunzipText(b64ToBytes(m[1])));
    }
    return parseSession(text);
  }
  const blobToB64 = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = () => reject(r.error); r.readAsDataURL(blob); });
  async function sessionBlob(kind) {
    const gz = await gzipText(JSON.stringify(sessionObject()));
    if (kind !== 'html') return gz;
    // this page as it was loaded, with the session inside
    const page = PAGE_SOURCE.replace(SESSION_TAG, '').replace(/^<html([^>]*?) data-theme="[^"]*"/, '<html$1')
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(P.name)} – ${esc(APP.name)}</title>`)
      .replace(/<\/body>\s*<\/html>\s*$/, `\x3cscript type="application/x-phylosense-session" id="psSession">${await blobToB64(gz)}\x3c/script>\n\x3c/body>\n\x3c/html>\n`);
    return new Blob(['<!DOCTYPE html>\n', page], { type: 'text/html' });
  }
  function updateDirty() {
    document.title = (dirty ? '• ' : '') + (P && P.name && !/^Untitled (project|session)$/.test(P.name) ? P.name + ' – ' : '') + APP.name;
    $('btnSave').classList.toggle('dirty', dirty);
    renderSessionTabs();
  }
  function afterChange() { autosaved = false; updateDirty(); scheduleAutosave(); }
  // Save: the first time, choose the kind of file; after that it goes back to the same file
  async function saveSession(as, kind) {
    const S = cur;
    if (!kind) {
      if (!as && S.fileKind) kind = S.fileKind;      // the kind of file the session came from or was saved to
      else { openSaveMenu(as ? $('btnSaveAs') : $('btnSave'), as); return; }
    }
    let blob = await sessionBlob(kind);
    const same = S.fileName && (kind === 'html' ? /\.html?$/i : /\.phylosense$/i).test(S.fileName);
    const name = same ? S.fileName : fileSafe(P.name) + KINDS[kind].ext;
    try {
      if (window.showSaveFilePicker && (as || !fileHandle || S.fileKind !== kind)) {
        const other = kind === 'html' ? 'phylosense' : 'html';
        const h = await window.showSaveFilePicker({ suggestedName: name, types: [KINDS[kind].type, KINDS[other].type], id: 'phylosense-sessions' });
        const picked = /\.html?$/i.test(h.name) ? 'html' : 'phylosense';             // the other type may be chosen in the dialog
        if (picked !== kind) { kind = picked; blob = await sessionBlob(kind); }
        fileHandle = h; S.fileKind = kind; S.fileName = h.name;
      }
      if (fileHandle && fileHandle.createWritable) {
        if (fileHandle.queryPermission && (await fileHandle.queryPermission({ mode: 'readwrite' })) !== 'granted') await fileHandle.requestPermission({ mode: 'readwrite' });
        const w = await fileHandle.createWritable(); await w.write(blob); await w.close();
        dirty = false; updateDirty(); autosaveNow(); toast(`Saved ${fileHandle.name}.` + (kind === 'html' ? ' Double-click it to open this session.' : '')); return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;                     // the person closed the save dialog
      fileHandle = null;                                             // no permission: fall back to a download
    }
    S.fileKind = kind;
    download(name, blob); dirty = false; updateDirty(); autosaveNow();
    toast('Session saved to your downloads.' + (kind === 'html' ? ' Double-click it to open this session.' : ''));
  }
  function openSaveMenu(anchor, as) {
    const mb = Math.max(1, Math.round(PAGE_SOURCE.length / 1e6));
    const items = [['phylosense', 'Session file (.phylosense)', `Small. Opens in ${APP.name} with Open… or by dragging it here, and with a double-click once ${APP.name} is installed as an app.`],
      ['html', 'Double-click file (.html)', `Opens ${APP.name} with this session when you double-click it, on any computer, without installing anything. About ${mb} MB, because it holds ${APP.name} itself.`]];
    if (isInstalled()) items.reverse();
    menu.innerHTML = `<div class="ttl">${as ? 'Save a copy of' : 'Save'} “${esc(P.name)}” as</div>` +
      items.map(([k, t, sub]) => `<button data-kind="${k}" style="max-width:330px"><b>${t}</b><span class="sub">${sub}</span></button>`).join('');
    menu.onclick = (ev) => { const b = ev.target.closest('[data-kind]'); if (!b) return; closeMenu(); saveSession(true, b.dataset.kind); };
    menu.hidden = false;
    const r = anchor.getBoundingClientRect(), mw = menu.offsetWidth;
    menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8)) + 'px'; menu.style.top = (r.bottom + 6) + 'px';
  }
  async function openSessionDialog() {
    if (window.showOpenFilePicker) {
      try {
        const [h] = await window.showOpenFilePicker({ id: 'phylosense-sessions', types: [{ description: APP.name + ' session', accept: { [SESSION_MIME]: [SESSION_EXT], 'text/html': ['.html', '.htm'], 'application/json': ['.json'] } }] });
        await openSessionFile(await h.getFile(), h); return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    $('openFile').click();
  }
  async function openSessionFile(file, handle) {
    try {
      const obj = await readSessionBlob(file), n = file.name.toLowerCase();
      const kind = /\.html?$/.test(n) ? 'html' : n.endsWith(SESSION_EXT) ? 'phylosense' : null;
      const open = sessions.find((S) => (S === cur ? P : S.P).sessionId && (S === cur ? P : S.P).sessionId === obj.sessionId);
      if (open && !confirm(`“${obj.name}” is already open in a tab. Open the file in another tab anyway?`)) { switchSession(open); return; }
      if (open) obj.sessionId = undefined;                           // a second copy keeps its own autosave
      await openInSession(Object.assign(newProject(), obj), { fileHandle: kind && handle ? handle : null, fileKind: kind, fileName: kind ? file.name : null });
      toast(`Opened ${file.name}.`);
    } catch (err) { toast('Could not open: ' + err.message, 5000); }
  }
  $('btnSave').onclick = () => saveSession(false);
  $('btnSaveAs').onclick = () => saveSession(true);
  $('btnOpen').onclick = openSessionDialog;
  $('openFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await openSessionFile(f, null); };
  $('btnNew').onclick = () => openInSession(newProject(), { tab: 'seqs' });
  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') { e.preventDefault(); $('btnNew').click(); return; }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); saveSession(e.shiftKey); }
    else if (k === 'o') { e.preventDefault(); openSessionDialog(); }
  });
  // files opened with the installed app (double-click a .phylosense, FASTA or tree file): sessions open in new tabs
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      if (!params || !params.files || !params.files.length) return;
      for (const h of params.files) {
        const f = await h.getFile(), n = f.name.toLowerCase();
        if (n.endsWith(SESSION_EXT) || n.endsWith('.json') || /\.html?$/.test(n)) { await openSessionFile(f, h); continue; }
        if (/\.(nwk|newick|tree|tre|treefile|nex|nexus)$/.test(n)) await importTreeFile(f);
        else { showTab('seqs'); await addFiles([f]); }
      }
    });
  }

  // ---- several sessions open at once: one tab each ----
  // The page shows one session at a time. Switching keeps everything of the others in memory, and an alignment, tree or
  // BLAST search that is running carries on in its own session; quick look-ups (taxonomy, domains…) finish first.
  const sessions = [];
  let cur = null, sessionSeq = 0, alnOwner = null, buildOwner = null, alnT0 = 0, buildT0 = 0;
  const shortJobs = new Set(), shortT0 = new Map();
  const hasContent = (p) => !!(p && (p.seqs.length || p.runs.length));
  const projOf = (S) => (S === cur ? P : S.P);
  const sessionBusy = (S) => !!(S.running.aln || S.running.tree || S.blast || alnOwner === S || buildOwner === S);
  function makeSession(p, info = {}) {
    return Object.assign({ id: 'T' + (++sessionSeq), P: p, dirty: false, autosaved: true, fileHandle: null, fileKind: null, undo: new Map(),
      running: { aln: null, tree: null }, ui: null, tab: null, hitsState: null, blast: null, done: false, fileName: null }, info);
  }
  function quick(name, fn) {                     // a short job: the session cannot be switched until it ends
    return async (...args) => { shortJobs.add(name); shortT0.set(name, performance.now()); try { return await fn(...args); } finally { shortJobs.delete(name); shortT0.delete(name); } };
  }
  const currentTab = () => ['home', 'seqs', 'aln', 'tree'].find((t) => !$('tab-' + t).hidden) || 'seqs';
  // pieces of the page that belong to one session (status lines, program output)
  const SESSION_UI = ['alnStatus', 'alnProgress', 'buildStatus', 'buildProgress', 'fetchStatus', 'alnLog', 'buildLog'];
  const ui = {           // write to the page when that session is shown, otherwise into its stored copy
    html(S, id, v) { if (S === cur) $(id).innerHTML = v; else if (S.ui) S.ui[id] = v; },
    text(S, id, v) { this.html(S, id, esc(v)); },
    log(S, id, t) { if (S === cur) appendLog($(id), t); else if (S.ui) { const L = (S.ui[id] || '') + esc(t) + '\n'; S.ui[id] = L.length > 400000 ? L.slice(-300000) : L; } },
  };
  function stashSession() {
    const S = cur; if (!S) return;
    Object.assign(S, { P, dirty, autosaved, fileHandle, undo: undoStacks, running, tab: currentTab() });
    S.hitsState = { hits, add: blastQueryToAdd, info: lastHitsInfo, open: !$('hitsPanel').hidden };
    S.ui = Object.fromEntries(SESSION_UI.map((id) => [id, $(id).innerHTML]));
    if (!autosaved && hasContent(P)) autosaveNow(S);
  }
  function restoreSession(S, opts = {}) {
    P = S.P; dirty = S.dirty; autosaved = S.autosaved; fileHandle = S.fileHandle; undoStacks = S.undo; running = S.running;
    const hs = S.hitsState || {}; hits = hs.hits || []; blastQueryToAdd = hs.add || null; lastHitsInfo = hs.info || null;
    loadProject(P, { tab: opts.tab || S.tab, home: opts.home });
    for (const id of SESSION_UI) $(id).innerHTML = (S.ui && S.ui[id]) || '';
    $('hitsPanel').hidden = true;
    if (hs.open && hits.length && lastHitsInfo) showHits(lastHitsInfo.total, lastHitsInfo.blast);
    $('livePanel').hidden = !(live && live.S === S && live.stages);
    if (live && live.S === S) { drawLive(); renderRuns(); }
    S.done = false; jobButtons(); renderSessionTabs(); updateDirty();
  }
  function switchSession(S, opts) {
    if (!S || S === cur) return true;
    if (shortJobs.size) { toast(`One moment: ${[...shortJobs][0]} is still running in this session.`); return false; }
    closeMenu(); stashSession(); cur = S; restoreSession(S, opts);
    return true;
  }
  // a new tab for a project (an untouched empty session is reused)
  async function openInSession(p, info = {}) {
    const blank = cur && !hasContent(P) && !dirty && !fileHandle && !sessionBusy(cur) && !shortJobs.size;
    const S = makeSession(p, { fileHandle: info.fileHandle || null, fileKind: info.fileKind || null, fileName: info.fileName || null, autosaved: true });
    if (blank) { const i = sessions.indexOf(cur); sessions[i] = S; cur = null; } else sessions.push(S);
    if (cur && !switchSession(S, info)) { sessions.splice(sessions.indexOf(S), 1); renderSessionTabs(); return null; }
    if (!cur) { cur = S; restoreSession(S, info); }
    if (hasContent(p)) autosaveNow(S);
    return S;
  }
  async function closeSession(S) {
    if (!S) return;
    const p = projOf(S), isDirty = S === cur ? dirty : S.dirty;
    if (S === cur && shortJobs.size) { toast(`One moment: ${[...shortJobs][0]} is still running in this session.`); return; }
    if (sessionBusy(S)) {
      if (!confirm(`Something is still running in “${p.name}”. Stop it and close the session?`)) return;
      if (buildOwner === S && runningEngine) runningEngine.stop();
      if (alnOwner === S) engines.mafft.stop();
      if (S.blast) S.blast.stop = true;
    } else if (isDirty && hasContent(p) && !confirm(`“${p.name}” has changes that are not saved to a file. Close it anyway?\n\nA copy stays under Recent sessions on the Home screen.`)) return;
    if (hasContent(p)) await autosaveNow(S);
    const i = sessions.indexOf(S);
    sessions.splice(i, 1);
    if (S === cur) {
      cur = null;
      const next = sessions[Math.min(i, sessions.length - 1)];
      if (next) { cur = next; restoreSession(next); }
      else await openInSession(newProject(), { home: true });
    }
    renderSessionTabs(); if (!$('tab-home').hidden) renderHome();
  }
  function renderSessionTabs() {
    const box = $('sessionTabs'), inp = $('projectName');
    if (!box || !cur) return;
    if (document.activeElement === inp) return;    // not while someone is typing the name
    inp.remove(); box.textContent = '';
    for (const S of sessions) {
      const on = S === cur, p = projOf(S), d = on ? dirty : S.dirty;
      const t = document.createElement('div');
      t.className = 'stab' + (on ? ' on' : ''); t.dataset.sid = S.id; t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(on));
      if (sessionBusy(S)) t.insertAdjacentHTML('beforeend', '<span class="spin" title="Running"></span>');
      if (on) { inp.value = p.name; inp.size = Math.max(8, Math.min(26, p.name.length + 1)); t.appendChild(inp); }
      else { const n = document.createElement('span'); n.className = 'nm'; n.textContent = p.name; t.appendChild(n); t.title = `Switch to “${p.name}”`; }
      if (S.done && !on) t.insertAdjacentHTML('beforeend', '<i class="ddot" title="Finished while you were in another session"></i>');
      else if (d && hasContent(p)) t.insertAdjacentHTML('beforeend', '<i class="udot" title="Changes not saved to a file"></i>');
      if (sessions.length > 1 || hasContent(p)) t.insertAdjacentHTML('beforeend', `<button class="x" data-close="${S.id}" title="Close this session" aria-label="Close ${esc(p.name)}">✕</button>`);
      box.appendChild(t);
    }
    const a = box.querySelector('.stab.on'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    tabFades();
  }
  function tabFades() {                          // a fade at the edge of the tab strip shows that more tabs are hidden there
    const b = $('sessionTabs');
    b.classList.toggle('fl', b.scrollLeft > 2); b.classList.toggle('fr', b.scrollLeft + b.clientWidth < b.scrollWidth - 2);
  }
  $('sessionTabs').addEventListener('scroll', tabFades, { passive: true });
  window.addEventListener('resize', tabFades);
  $('sessionTabs').addEventListener('wheel', (e) => {      // the mouse wheel scrolls the tab strip sideways
    const b = $('sessionTabs');
    if (b.scrollWidth > b.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { b.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  $('sessionTabs').addEventListener('click', (e) => {
    const x = e.target.closest('[data-close]');
    if (x) { e.stopPropagation(); closeSession(sessions.find((S) => S.id === x.dataset.close)); return; }
    const t = e.target.closest('.stab'); if (!t || e.target === $('projectName')) return;
    switchSession(sessions.find((S) => S.id === t.dataset.sid));
  });
  $('sessionTabs').addEventListener('auxclick', (e) => { const t = e.target.closest('.stab'); if (t && e.button === 1) { e.preventDefault(); closeSession(sessions.find((S) => S.id === t.dataset.sid)); } });
  $('projectName').addEventListener('input', () => { $('projectName').size = Math.max(8, Math.min(26, $('projectName').value.length + 1)); });
  $('projectName').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') $('projectName').blur(); });
  $('projectName').addEventListener('blur', () => renderSessionTabs());
  // buttons of the long jobs follow the session shown; the programs run one job at a time
  function jobButtons() {
    const S = cur;
    $('btnAlign').disabled = !!alnOwner; $('btnAlignStop').disabled = alnOwner !== S;
    $('btnAlign').title = alnOwner && alnOwner !== S ? `MAFFT is aligning “${projOf(alnOwner).name}”; wait until it finishes` : '';
    $('btnBuild').disabled = !!buildOwner; $('btnBuildStop').disabled = buildOwner !== S;
    $('btnBuild').title = buildOwner && buildOwner !== S ? `A tree is being built in “${projOf(buildOwner).name}”; wait until it finishes` : '';
    $('btnBlast').disabled = !!S.blast; $('btnBlastStop').hidden = !S.blast;
  }
  function sessionChanged(S) {                   // a job changed a session: keep it (also when it is not shown)
    if (S === cur) { markDirty(); return; }
    S.dirty = true; S.autosaved = false; autosaveNow(S); renderSessionTabs();
  }
  function jobFinished(S, msg) {                 // a job ended while its session was not shown
    if (S === cur) return;
    S.done = true; renderSessionTabs(); if (msg) toast(msg, 4000);
  }
  // ---- a big notice in the middle of the screen while a job runs ----
  // Shows every running job of every session (BLAST, MAFFT, tree builds, and the quick look-ups) with the time it has
  // run, what it is doing, and Show / Stop buttons. Jobs shorter than a second never show it. When a job ends, its
  // result shows for a few seconds (big, then small, so it does not cover the results; a click elsewhere closes it).
  // "Hide" makes it a small button at the bottom right until a new job starts.
  const JP_AFTER = 1000, JP_DONE_BIG = 4000, JP_DONE_FOR = 12000;   // finished jobs: big for 4 s, then small until 12 s
  const jp = { shown: new Map(), done: [], min: store.get(APP.name + '-jobpanel', '') === 'small', minKeys: new Set(), sig: '' };
  const jpCap = (t) => t.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase());
  const jpStatus = (S, id) => {                  // the status line of a session, as text
    if (!id) return '';
    if (S === cur) return $(id).textContent.trim();
    const d = document.createElement('div'); d.innerHTML = (S.ui && S.ui[id]) || ''; return d.textContent.trim();
  };
  function activeJobs() {
    const out = [];
    for (const S of sessions) {
      if (alnOwner === S) out.push({ key: `aln:${S.id}:${alnT0}`, S, t0: alnT0, title: 'Aligning with MAFFT', head: 'MAFFT is aligning your sequences', end: 'Alignment', page: 'aln', status: 'alnStatus',
        detail: typeof S.running.aln === 'string' && S.running.aln.includes('·') ? jpCap(S.running.aln.split('·').pop().trim()) : 'Starting', stop: () => engines.mafft.stop() });
      if (buildOwner === S) {
        const r = S.running.tree || {};
        out.push({ key: `build:${S.id}:${buildT0}`, S, t0: buildT0, title: 'Building the tree', head: 'A tree is being built', end: 'Tree building', page: 'tree', status: 'buildStatus', detail: r.text || 'Starting', pct: r.pct, stop: () => { if (runningEngine) runningEngine.stop(); } });
      }
      if (S.blast) {
        const b = S.blast;
        out.push({ key: `blast:${S.id}:${b.t0}`, S, t0: b.t0, title: 'BLAST search at EMBL-EBI', head: 'BLAST is running', end: 'BLAST search', page: 'seqs', status: 'fetchStatus',
          detail: /in the queue/.test(b.text) ? 'Waiting in the queue at EMBL-EBI' : /is running/.test(b.text) ? 'Searching the database at EMBL-EBI' : (b.text || 'Sending the query…').replace(/ · \d[\s\S]*$/, ''),
          id: b.id, stop: () => { b.stop = true; } });
      }
    }
    for (const [name, t0] of shortT0) out.push({ key: `quick:${name}:${t0}`, S: cur, t0, title: jpCap(name), head: jpCap(name) + '…', detail: 'Usually a few seconds. Sessions can be switched when it ends.', quick: true });
    return out;
  }
  function renderJobPanel() {
    const now = performance.now(), act = activeJobs().filter((j) => now - j.t0 >= JP_AFTER), keys = new Set(act.map((j) => j.key));
    for (const [k, j] of jp.shown) if (!keys.has(k)) {        // a job that was on the panel has ended: show how it ended for a while
      jp.shown.delete(k);
      if (!j.quick) jp.done.push(Object.assign({}, j, { endAt: now }));
    }
    for (const j of act) jp.shown.set(j.key, j);
    jp.done = jp.done.filter((d) => now - d.endAt < JP_DONE_FOR && sessions.includes(d.S));
    if (act.some((j) => !jp.minKeys.has(j.key)) && store.get(APP.name + '-jobpanel', '') !== 'small') jp.min = false;   // a new job: big again
    const panel = $('jobPanel'), pill = $('jobPill');
    if (!act.length && !jp.done.length) { panel.hidden = pill.hidden = true; jp.sig = ''; return; }
    const outcome = (d) => { const t = jpStatus(d.S, d.status); return { text: t || 'Finished', bad: /did not|not work|failed|error|stopped|could not|no hits/i.test(t) }; };
    const many = sessions.length > 1;
    const rows = act.map((j) => ({ j, done: false })).concat(jp.done.map((d) => ({ j: d, done: true, o: outcome(d) })));
    const allDone = !act.length, anyBad = rows.some((r) => r.done && r.o.bad);
    const small = jp.min || (allDone && now - Math.max(...jp.done.map((d) => d.endAt)) > JP_DONE_BIG);
    const sig = rows.map((r) => r.j.key + (r.done ? ':d' : '')).join('|') + (small ? ':min' : '') + ':' + cur.id + ':' + currentTab() + ':' + sessions.length;
    if (sig !== jp.sig) {
      jp.sig = sig;
      $('jpList').innerHTML = rows.map(({ j, done, o }) => `<div class="jrow${done ? (o.bad ? ' bad' : ' ok') : ''}" data-key="${esc(j.key)}">
        <div class="jicon">${done ? `<span class="mark">${o.bad ? '!' : '✓'}</span>` : '<span class="spin"></span>'}</div>
        <div><div class="jt">${esc(j.title)}${many || j.S !== cur ? `<span class="jsess">in “${esc(projOf(j.S).name)}”</span>` : ''}</div>
          <div class="jd" data-f="d"></div>${j.id ? `<div class="jid">job ${esc(j.id)}</div>` : ''}
          ${done ? '' : `<div class="jbar"><i data-f="bar"></i></div>`}</div>
        <div class="jside"><div class="jtime" data-f="t"></div><div class="jbtns">
          ${j.page && (j.S !== cur || currentTab() !== j.page) ? `<button class="small" data-jp="show">${done && !o.bad ? 'Show result' : 'Show'}</button>` : ''}
          ${!done && j.stop ? '<button class="small" data-jp="stop">Stop</button>' : ''}</div></div></div>`).join('');
      $('jpMin').textContent = allDone ? 'Close' : 'Hide';
      $('jpFoot').hidden = allDone;
    }
    for (const { j, done, o } of rows) {           // the parts that change every moment
      const row = $('jpList').querySelector(`[data-key="${CSS.escape(j.key)}"]`); if (!row) continue;
      row.querySelector('[data-f=d]').textContent = done ? o.text : j.detail || '';
      row.querySelector('[data-f=t]').textContent = fmtTime(((done ? j.endAt : now) - j.t0) / 1000).replace(/\.\d/, '');
      const bar = row.querySelector('[data-f=bar]');
      if (bar) { const has = j.pct != null && isFinite(j.pct); bar.parentElement.classList.toggle('ind', !has); bar.style.width = has ? Math.max(3, Math.min(100, j.pct)) + '%' : ''; }
    }
    const lead = act[0];
    $('jpTitle').textContent = allDone ? (rows.length === 1 ? `${rows[0].j.end} ${anyBad ? 'ended' : 'finished'}` : 'Jobs finished')
      : act.length === 1 ? lead.head : `${act.length} jobs are running`;
    panel.classList.toggle('alldone', allDone); panel.classList.toggle('bad', allDone && anyBad);
    panel.hidden = small; pill.hidden = !small;
    pill.classList.toggle('alldone', allDone);
    $('jpPillText').textContent = allDone ? (rows.length === 1 ? `${rows[0].j.end} ${anyBad ? 'ended' : 'finished'}` : 'Jobs finished') : act.length === 1 ? `${lead.title} · ${fmtTime((now - lead.t0) / 1000).replace(/\.\d/, '')}` : `${act.length} jobs running`;
  }
  $('jpList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-jp]'), row = e.target.closest('.jrow'); if (!b || !row) return;
    const j = jp.shown.get(row.dataset.key) || jp.done.find((d) => d.key === row.dataset.key); if (!j) return;
    if (b.dataset.jp === 'stop') { j.stop(); b.disabled = true; b.textContent = 'Stopping…'; return; }
    if (j.S !== cur && !switchSession(j.S)) return;
    showTab(j.page);
    if (jp.done.includes(j)) jp.done.splice(jp.done.indexOf(j), 1);
    jp.sig = ''; renderJobPanel();
  });
  $('jpMin').onclick = () => {
    if ($('jpMin').textContent === 'Close') { jp.done = []; renderJobPanel(); return; }
    jp.min = true; jp.minKeys = new Set(jp.shown.keys()); jp.sig = ''; renderJobPanel();
  };
  $('jobPill').onclick = () => {
    if ($('jobPill').classList.contains('alldone')) jp.done.forEach((d) => { d.endAt = performance.now(); });   // finished: big again for a moment
    jp.min = false; jp.sig = ''; renderJobPanel();
  };
  document.addEventListener('pointerdown', (e) => {   // a click elsewhere closes a notice that only reports finished jobs
    if (!jp.done.length || $('jobPanel').hidden || !$('jobPanel').classList.contains('alldone')) return;
    if (!e.target.closest('#jobPanel, #jobPill')) { jp.done = []; renderJobPanel(); }
  });
  setInterval(renderJobPanel, 500);

  window.addEventListener('beforeunload', (e) => {
    const unsafe = sessions.some((S) => (S === cur ? dirty && !autosaved : S.dirty && !S.autosaved) && hasContent(projOf(S)));
    if (unsafe || sessions.some(sessionBusy)) { e.preventDefault(); e.returnValue = ''; }
  });

  // ---- autosave: the session is kept in this browser (IndexedDB) a few seconds after each change ----
  const idb = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((resolve, reject) => {
        let r; try { r = indexedDB.open(APP.name, 1); } catch (e) { reject(e); return; }
        r.onupgradeneeded = () => r.result.createObjectStore('sessions', { keyPath: 'id' });
        r.onsuccess = () => { this.db = r.result; resolve(this.db); };
        r.onerror = () => reject(r.error);
      });
    },
    async req(mode, fn) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const t = db.transaction('sessions', mode), q = fn(t.objectStore('sessions'));
        t.oncomplete = () => resolve(q ? q.result : undefined); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
      });
    },
    put(rec) { return this.req('readwrite', (st) => st.put(rec)); },
    del(id) { return this.req('readwrite', (st) => st.delete(id)); },
    get(id) { return this.req('readonly', (st) => st.get(id)); },
    all() { return this.req('readonly', (st) => st.getAll()); },
  };
  const KEEP_SESSIONS = 10;
  let autosaveTimer = null;
  function scheduleAutosave() { clearTimeout(autosaveTimer); autosaveTimer = setTimeout(() => autosaveNow(), 2500); }
  function sessionSummary(p) {
    const a = p.alignment;
    return { seqs: (p.seqs || []).length, aln: a ? `${a.rows.length} × ${a.rows[0].length}` : '', trees: (p.runs || []).length };
  }
  async function autosaveNow(S = cur) {            // keep a session in this browser (the one shown, unless another is given)
    if (S === cur) clearTimeout(autosaveTimer);
    const p = S ? projOf(S) : P;
    if (!hasContent(p)) return;
    if (!p.sessionId) p.sessionId = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    try {
      const data = await gzipText(JSON.stringify(sessionObject(p)));
      await idb.put({ id: p.sessionId, name: p.name, savedAt: Date.now(), summary: sessionSummary(p), data });
      if (S === cur) autosaved = true; else if (S) S.autosaved = true;
      const all = (await idb.all()).sort((x, y) => y.savedAt - x.savedAt);
      const open = new Set(sessions.map((x) => projOf(x).sessionId));
      for (const old of all.slice(KEEP_SESSIONS)) if (!open.has(old.id)) await idb.del(old.id);
      if (!$('tab-home').hidden) renderRecent();
    } catch (e) { /* autosave is a convenience; saving to a file always works */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    for (const S of sessions) if ((S === cur ? !autosaved : !S.autosaved)) autosaveNow(S);
  });
  async function openRecent(id) {
    try {
      const open = sessions.find((S) => projOf(S).sessionId === id);
      if (open) { if (switchSession(open)) showTab(P.runs.length ? 'tree' : P.alignment ? 'aln' : 'seqs'); return; }
      const rec = await idb.get(id); if (!rec) { toast('That session is no longer stored.'); renderRecent(); return; }
      const obj = await readSessionBlob(rec.data);
      if (await openInSession(Object.assign(newProject(), obj))) toast(`Opened "${rec.name}".`);
    } catch (e) { toast('Could not open: ' + e.message, 5000); }
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString(); };
  const summaryText = (x) => [x.seqs ? `${x.seqs} sequences` : '', x.aln ? `alignment ${x.aln}` : '', x.trees ? `${x.trees} tree${x.trees > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') || 'empty';
  async function renderRecent() {
    let list = [];
    try { list = (await idb.all()).sort((x, y) => y.savedAt - x.savedAt); } catch (e) { list = []; }
    $('homeRecentCard').hidden = !list.length;
    const open = new Set(sessions.map((S) => projOf(S).sessionId).filter(Boolean));
    $('homeRecent').innerHTML = list.map((r) => `<div class="ritem"><div><b>${esc(r.name || UNTITLED)}</b>${open.has(r.id) ? `<span class="cur">${P && P.sessionId === r.id ? 'shown now' : 'open in a tab'}</span>` : ''}<div class="small muted">${esc(summaryText(r.summary || {}))} · saved ${esc(ago(r.savedAt))}</div></div>
      <span class="row"><button class="small" data-ropen="${esc(r.id)}">${open.has(r.id) ? (P && P.sessionId === r.id ? 'Continue' : 'Switch to it') : 'Open'}</button>${open.has(r.id) ? '' : `<button class="small iconly" data-rdel="${esc(r.id)}" title="Remove from this list">✕</button>`}</span></div>`).join('');
  }
  $('homeRecent').addEventListener('click', async (e) => {
    const o = e.target.closest('[data-ropen]'), d = e.target.closest('[data-rdel]');
    if (o) openRecent(o.dataset.ropen);
    else if (d) { await idb.del(d.dataset.rdel).catch(() => {}); renderRecent(); }
  });
  $('homeRecentClear').onclick = async () => {
    if (!confirm('Remove all recent sessions from this browser? Session files you saved are not affected.')) return;
    const open = new Set(sessions.map((S) => projOf(S).sessionId));
    try { for (const r of await idb.all()) if (!open.has(r.id)) await idb.del(r.id); } catch (e) { /* ignore */ }
    renderRecent();
  };

  // ---- installing as an app (Edge and Chrome offer it when the page comes from a web site) ----
  let installEvt = null;
  const isInstalled = () => !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches));
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; updateInstallUI(); });
  window.addEventListener('appinstalled', () => { installEvt = null; updateInstallUI(); toast(`${APP.name} is installed: find it in your Start menu or app list.`); });
  function updateInstallUI() {
    const can = !!installEvt && !isInstalled();
    $('btnInstall').hidden = !can; $('homeInstallBtn').hidden = !can;
    $('homeInstallText').innerHTML = isInstalled()
      ? `${esc(APP.name)} is running as an installed app. Double-click a .phylosense file to open it here.`
      : can ? `Install ${esc(APP.name)} to give it its own window and a Start-menu entry. The installed app works without internet and opens .phylosense session files when you double-click them.`
      : location.protocol === 'file:'
        ? `This file already works offline. To install ${esc(APP.name)} as an app, open the online version, <a href="${esc(APP.url)}" target="_blank" rel="noopener">${esc(APP.url.replace(/^https?:\/\//, ''))}</a>, in Edge or Chrome and click <b>Install</b>.`
        : 'Use the browser menu to install this site as an app (in Edge: Apps → Install this site as an app).';
  }
  const doInstall = async () => { if (!installEvt) return; const e = installEvt; e.prompt(); try { await e.userChoice; } catch (er) { /* closed */ } installEvt = null; updateInstallUI(); };
  $('btnInstall').onclick = doInstall; $('homeInstallBtn').onclick = doInstall;

  // ---- the Home screen ----
  const DEMO_NWK = '__DEMO_NWK__';
  const DEMO_GROUPS = { Ecoli: 0, Vchole: 0, Hinflu: 0, Paerug: 0, Xfasti: 0, Baphid: 0, Bsubti: 1, Spneum: 1, Sorali: 1, Nmenin: 2, Ngonor: 2, Nlacta: 2, Nciner: 2, Nflave: 2, Rconor: 3, Rtyphi: 3, Rprowa: 3, Rbelli: 3, Rfelis: 3, Mxanth: 5, Aaeoli: 4 };
  let homeArtKey = '';
  function renderHomeArt() {
    const key = document.documentElement.dataset.theme + ':' + PALETTE.join('');
    if (key === homeArtKey) return; homeArtKey = key;
    try {
      const t = TreeKit.ladderize(TreeKit.midpointRoot(TreeKit.parseNewick(DEMO_NWK)));
      const g = (l) => DEMO_GROUPS[(l.name.split('_')[1] || '')] ?? 4;
      const pure = new Map();
      (function w(n) { if (!n.children.length) { pure.set(n, g(n)); return; } n.children.forEach(w); const v = n.children.map((c) => pure.get(c)); pure.set(n, v.every((x) => x === v[0]) ? v[0] : null); })(t);
      (function m(n, inside) { const v = pure.get(n); if (v != null && !inside && n.children.length && n !== t) n.color = PALETTE[v] || OTHER; n.children.forEach((c) => m(c, inside || (v != null && n !== t))); })(t, false);
      const r = TreeKit.render(t, { layout: 'half', phylogram: false, curved: true, cladeFill: 'wedge', names: false, width: 560, fontSize: 13, lineWidth: 1.6,
        support: 'off', interactive: false, showLegend: false, background: false, style: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'publication',
        columns: [{ type: 'strip', title: '', color: (l) => PALETTE[g(l)] || OTHER }] });
      $('homeArt').innerHTML = r.svg;
    } catch (e) { $('homeArt').innerHTML = ''; }
  }
  function renderHome() {
    renderHomeArt();
    const has = P && (P.seqs.length || P.runs.length);
    $('homeContinueCard').hidden = !has;
    if (has) {
      $('homeContinueInfo').textContent = `${P.name} · ${summaryText(sessionSummary(P))}` + (dirty ? ' · not saved to a file yet' : '');
      const b = [['seqs', 'Sequences'], ['aln', 'Alignment'], ['tree', 'Tree']].filter(([t]) => t === 'seqs' || (t === 'aln' ? P.alignment || P.seqs.length : P.runs.length || P.alignment));
      $('homeContinueBtns').innerHTML = b.map(([t, l], i) => `<button class="${i === b.length - 1 ? 'primary' : ''}" data-go="${t}">${l} →</button>`).join('');
    }
    renderRecent(); updateInstallUI();
  }
  $('homeContinueBtns').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) showTab(b.dataset.go); });
  $('btnHome').onclick = () => showTab('home');
  $('homeStart').onclick = async () => { if (hasContent(P)) { if (!(await openInSession(newProject(), { tab: 'seqs' }))) return; } showTab('seqs'); };
  $('homeExample').onclick = async () => { if (hasContent(P)) { if (!(await openInSession(newProject(), { tab: 'seqs' }))) return; } showTab('seqs'); $('exPbp').click(); };
  $('homeOpen').onclick = openSessionDialog;
  $('homeTree').onclick = () => $('treeFile').click();
  $('projectName').onchange = () => { P.name = $('projectName').value.trim() || UNTITLED; markDirty(); };
  function loadProject(p, opts = {}) {
    P = p; keptCache = null; metaCache.key = null; viewer.motif = null; zoom = 1; panelSig = '';
    const oldView = P.view || {};
    P.view = Object.assign(defaultView(), oldView);
    if (oldView.showSupport === false && !oldView.support) P.view.support = 'off';
    P.view.aln = Object.assign(defaultView().aln, oldView.aln || {});
    usePalette();
    P.motifs = P.motifs || []; P.styles = P.styles || []; P.alnView = Object.assign(defaultAlnView(), P.alnView || {});
    fillStyles();
    $('projectName').value = P.name;
    fillTreeOptions(); fillMetaControls();
    renderSeqs(); refreshAlignmentState(); renderRuns();
    $('motifInfo').textContent = '';
    showTab(opts.home ? 'home' : opts.tab || (P.runs.length ? 'tree' : P.alignment ? 'aln' : 'seqs'));
  }

  // ===================== 10b. the guide =====================
  function openGuide(id) {
    const dlg = $('guideDlg'), art = $('guideArticle');
    if (!$('guideToc').childElementCount) {
      $('guideToc').innerHTML = [...art.querySelectorAll('h2, h3')].map((h) => `<a href="#${h.id}" data-guide="${h.id}" class="${h.tagName === 'H3' ? 'sub' : ''}">${esc(h.textContent)}</a>`).join('');
    }
    if (!dlg.open) dlg.showModal();
    const el = id && document.getElementById(id);
    art.scrollTop = el ? el.offsetTop - 10 : 0;
    markGuideToc();
  }
  function markGuideToc() {
    const art = $('guideArticle'), hs = [...art.querySelectorAll('h2, h3')];
    let cur = hs[0];
    for (const h of hs) if (h.offsetTop - 30 <= art.scrollTop) cur = h;
    for (const a of $('guideToc').children) a.classList.toggle('on', cur && a.dataset.guide === cur.id);
  }
  $('guideArticle').addEventListener('scroll', () => requestAnimationFrame(markGuideToc));
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-guide]'); if (!g) return; e.preventDefault(); openGuide(g.dataset.guide); });
  $('btnGuide').onclick = () => openGuide();
  $('guideClose').onclick = () => $('guideDlg').close();
  // find words in the guide: Enter jumps to the next match
  let guideHit = -1;
  function findInGuide(q) {
    const art = $('guideArticle');
    for (const m of art.querySelectorAll('mark.gfind')) { const p = m.parentNode; m.replaceWith(document.createTextNode(m.textContent)); p.normalize(); }
    q = q.trim().toLowerCase(); $('guideFind').classList.remove('nf');
    if (!q) return;
    const hitsG = [], walk = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { const t = n.nodeValue.toLowerCase(); for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) hitsG.push([n, i]); }
    if (!hitsG.length) { $('guideFind').classList.add('nf'); return; }
    guideHit = (guideHit + 1) % hitsG.length;
    const [node, i] = hitsG[guideHit], r = document.createRange();
    r.setStart(node, i); r.setEnd(node, i + q.length);
    const m = document.createElement('mark'); m.className = 'gfind'; r.surroundContents(m);
    art.scrollTop = Math.max(0, m.offsetTop - art.clientHeight / 3);
  }
  $('guideFind').addEventListener('input', () => { guideHit = -1; });
  $('guideFind').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); findInGuide($('guideFind').value); } });

  // ===================== 10c. side panels: the options in categories =====================
  const SECT_KEY = APP.name + '-sections', SIDE_KEY = APP.name + '-panels';
  const sectState = store.get(SECT_KEY, {}), sideState = store.get(SIDE_KEY, {});
  function setPanelFolded(panel, on) {
    const ws = document.querySelector(`.side[data-panel="${panel}"]`).closest('.ws');
    if (ws.classList.contains('collapsed') === on) return;
    ws.classList.toggle('collapsed', on); sideState[panel] = on; store.set(SIDE_KEY, sideState);
    const tog = ws.querySelector('.side-tog'); tog.title = on ? 'Show the options' : 'Hide this panel'; tog.setAttribute('aria-label', tog.title);
    requestAnimationFrame(() => {                // the main area changed width
      if (panel === 'tree' && !$('tab-tree').hidden) renderTree({ keepScroll: true });
      if (panel === 'aln' && !$('tab-aln').hidden && P.alignment) { drawOverview(); sizeDetail(); drawDetail(); }
    });
  }
  for (const aside of document.querySelectorAll('.side')) {
    const panel = aside.dataset.panel, ws = aside.closest('.ws');
    if (sideState[panel]) { ws.classList.add('collapsed'); const tog = ws.querySelector('.side-tog'); tog.title = 'Show the options'; }
    aside.querySelector('.side-tog').onclick = () => setPanelFolded(panel, !ws.classList.contains('collapsed'));
    for (const d of aside.querySelectorAll('details.sect')) {
      const key = panel + ':' + d.dataset.sect;
      if (key in sectState) d.open = !!sectState[key]; else if (sectState['*']) d.open = true;
      d.addEventListener('toggle', () => { sectState[key] = d.open; store.set(SECT_KEY, sectState); });
      d.querySelector('summary').addEventListener('click', (e) => {          // on the folded rail an icon opens its category
        if (!ws.classList.contains('collapsed')) return;
        e.preventDefault(); setPanelFolded(panel, false); d.open = true;
        requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest' }));
      });
    }
  }
  // the panels sit below the sticky header, whatever its height
  const topbar = document.querySelector('.topbar');
  const setHdr = () => document.documentElement.style.setProperty('--hdr', topbar.offsetHeight + 'px');
  if (window.ResizeObserver) new ResizeObserver(setHdr).observe(topbar);
  setHdr();

  // ===================== 11. tabs and start-up =====================
  function setStep(tab, cls, info, pct) {
    const el = document.querySelector(`.step[data-tab="${tab}"]`);
    el.classList.remove('done', 'stale', 'run', 'indet');
    for (const c of (cls || '').split(' ').filter(Boolean)) el.classList.add(c);
    el.querySelector('small').textContent = info || '';
    if (pct != null) el.style.setProperty('--p', Math.max(3, Math.min(100, pct)) + '%');
  }
  function updateTabs() {
    const inc = included(), n = inc.length, a = P.alignment;
    if (!P.seqs.length) setStep('seqs', '', 'Add sequences');
    else {
      const lens = inc.map((s) => s.seq.replace(/[-.]/g, '').length);
      setStep('seqs', n >= 2 ? 'done' : '', `${n} ${P.seqType === 'protein' ? 'proteins' : 'sequences'}` + (lens.length ? ` · ${Math.min(...lens)}–${Math.max(...lens)} ${isDNA() ? 'bp' : 'aa'}` : ''));
    }
    if (running.aln) setStep('aln', 'run indet', running.aln);
    else if (!a) setStep('aln', '', n >= 2 ? 'Ready to align' : '');
    else if (a.sig !== inputSignature()) setStep('aln', 'stale', 'needs update');
    else setStep('aln', 'done', `${a.rows.length} × ${a.rows[0].length.toLocaleString()} · ${a.method.replace(' (codon-aware)', ', codon-aware')}`);
    if (running.tree) setStep('tree', 'run' + (running.tree.pct == null ? ' indet' : ''), running.tree.text, running.tree.pct);
    else if (P.runs.length) { const r = currentRun(); setStep('tree', 'done', `${P.runs.length} tree${P.runs.length > 1 ? 's' : ''}` + (r ? ` · showing ${r.label}` : '')); }
    else setStep('tree', '', a ? 'Ready to build' : '');
    $('treeNoAln').hidden = !!a; $('buildCard').hidden = !a;
    if (a) {
      const cols = keptColumns();
      $('treeInput').textContent = `Input: ${a.rows.length} sequences × ${cols.length} columns${P.trim.on ? ` (columns with more than ${P.trim.pct}% gaps removed)` : ''}`;
    }
  }
  function showTab(name) {
    for (const s of ['home', 'seqs', 'aln', 'tree']) $('tab-' + s).hidden = s !== name;
    if (name === 'home') renderHome();
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    if (name === 'aln') renderAlignment();
    if (name === 'tree') { updateTabs(); renderRuns(); renderTree(); }
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  $('goAlign').onclick = () => showTab('aln');
  $('goTree').onclick = () => showTab('tree');
  $('treeGoAln').onclick = () => showTab('aln');
  $('btnTheme').onclick = () => { store.set(THEME_KEY, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); themeChanged(); };
  $('btnTheme').oncontextmenu = (e) => { e.preventDefault(); store.set(THEME_KEY, 'auto'); themeChanged(); toast('The colour theme now follows your computer.'); };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (store.get(THEME_KEY, 'auto') === 'auto') themeChanged(); });

  applyTheme();
  P = newProject();
  cur = makeSession(P); sessions.push(cur);
  running = cur.running; undoStacks = cur.undo;  // the page and the first session share their job state from the start
  loadProject(P, { home: !/^#(seqs|aln|tree)$/.test(location.hash) });   // PhyloSense.html#seqs opens straight on a step
  updateDirty(); jobButtons();
  (async () => {                                 // this page is a session file: open the session inside it
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const tag = $('psSession'); if (!tag || !tag.textContent.trim()) return;
    try {
      const obj = parseSession(await gunzipText(b64ToBytes(tag.textContent)));
      const file = decodeURIComponent(location.pathname.split('/').pop() || '');
      await openInSession(Object.assign(newProject(), obj), { fileKind: 'html', fileName: file });
      toast(`Opened ${file || obj.name}. Save (Ctrl+S) asks once where to save; choose this same file to update it.`, 6000);
    } catch (e) { toast('The session in this file could not be opened: ' + e.message, 6000); }
  })();
  for (const e of Object.values(engines)) e.start();
  // expose a few things for automated tests
  // About & licences (the text is packed into the page by build.py)
  $('btnAbout').onclick = () => {
    $('aboutText').textContent = $('licences').textContent.replace(/&lt;/g, '<');
    $('aboutDlg').showModal();
  };
  $('aboutClose').onclick = () => $('aboutDlg').close();

  // Installable app (GitHub Pages and other web sites): link the manifest and register the offline
  // service worker, but only when they sit next to the page. Opened as a file, nothing happens here.
  if (/^https?:$/.test(location.protocol) && navigator.onLine !== false) {
    const exists = (u) => fetch(u, { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok).catch(() => false);
    exists('manifest.webmanifest').then((ok) => {
      if (!ok || document.querySelector('link[rel=manifest]')) return;
      const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
    });
    if ('serviceWorker' in navigator) exists('sw.js').then((ok) => { if (ok) navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  window.__app = { get project() { return P; }, get sessions() { return sessions.map((S) => ({ id: S.id, name: projOf(S).name, current: S === cur, dirty: S === cur ? dirty : S.dirty, busy: sessionBusy(S), fileKind: S.fileKind })); }, engines, showTab, TreeKit };
})();
