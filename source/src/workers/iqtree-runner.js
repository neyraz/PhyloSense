// ---- IQ-TREE Web Worker (after shared.js and the Emscripten glue) ----
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'init') return handleInit(m);
  if (m.type !== 'run') return;
  const log = makeLogger();
  let mod, early = false;
  // earlyModel: as soon as ModelFinder has written its results, send them, so the page can stop
  // this worker instead of waiting for IQ-TREE to polish the parameters of the chosen model
  const earlyModel = (t) => {
    if (!m.earlyModel || early || !/^All model information printed to/.test(t)) return;
    early = true; log.flush();
    let bytes = null; try { bytes = mod.FS.readFile('/work/run.model.gz'); } catch (e) { /* not written */ }
    self.postMessage({ type: 'early', files: { model: bytes } });
  };
  try {
    mod = await engineInstance(createIQTree, engine, { print: (t) => { log.out(t); earlyModel(t); if (/^(Iteration|UFBoot|\s*\d+\s+[A-Z]|NOTE:|Estimate|Create|Perform|Computing|Optimizing)/.test(t)) sendProgress(t.slice(0, 120)); }, printErr: log.out });
  } catch (e) { self.postMessage({ type: 'error', text: 'Could not start IQ-TREE: ' + (e && e.message || e) }); return; }
  mod.FS.mkdir('/work');
  mod.FS.writeFile('/work/alignment.fasta', m.alignment);
  if (m.files) for (const [name, text] of Object.entries(m.files)) mod.FS.writeFile('/work/' + name, text);   // e.g. a fixed tree
  const t0 = performance.now();
  let status = 0;
  try { status = mod.callMain(['-s', '/work/alignment.fasta', '--prefix', '/work/run', ...m.args]); }
  catch (e) { if (e && e.name === 'ExitStatus') status = e.status; else { status = -1; log.out('Engine stopped: ' + (e && e.message || e)); } }
  const ms = performance.now() - t0;
  log.flush();
  const files = {};
  for (const ext of ['treefile', 'contree', 'iqtree', 'log', 'state']) {
    try { files[ext] = mod.FS.readFile('/work/run.' + ext, { encoding: 'utf8' }); } catch (e) { /* not produced */ }
  }
  // ancestral states: keep only the alignment columns that were asked for (the full file can be many MB)
  if (files.state && m.stateSites) {
    const want = new Set(m.stateSites.map(String));
    files.state = files.state.split('\n').filter((l) => !l || l[0] === '#' || l.startsWith('Node\t') || want.has(l.split('\t')[1])).join('\n');
  }
  if (!files.treefile && m.needTree !== false) { self.postMessage({ type: 'error', text: 'IQ-TREE stopped without a tree (see the output log).' }); return; }
  if (!files.iqtree && !files.treefile) { self.postMessage({ type: 'error', text: 'IQ-TREE stopped early (see the output log).' }); return; }
  self.postMessage({ type: 'done', status, ms, files });
};
