// ---- IQ-TREE Web Worker (after shared.js and the Emscripten glue) ----
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'init') return handleInit(m);
  if (m.type !== 'run') return;
  const log = makeLogger();
  let mod;
  try {
    mod = await engineInstance(createIQTree, engine, { print: (t) => { log.out(t); if (/^(Iteration|UFBoot|\s*\d+\s+[A-Z]|NOTE:|Estimate|Create|Perform|Computing|Optimizing)/.test(t)) sendProgress(t.slice(0, 120)); }, printErr: log.out });
  } catch (e) { self.postMessage({ type: 'error', text: 'Could not start IQ-TREE: ' + (e && e.message || e) }); return; }
  mod.FS.mkdir('/work');
  mod.FS.writeFile('/work/alignment.fasta', m.alignment);
  const t0 = performance.now();
  let status = 0;
  try { status = mod.callMain(['-s', '/work/alignment.fasta', '--prefix', '/work/run', ...m.args]); }
  catch (e) { if (e && e.name === 'ExitStatus') status = e.status; else { status = -1; log.out('Engine stopped: ' + (e && e.message || e)); } }
  const ms = performance.now() - t0;
  log.flush();
  const files = {};
  for (const ext of ['treefile', 'contree', 'iqtree', 'log']) {
    try { files[ext] = mod.FS.readFile('/work/run.' + ext, { encoding: 'utf8' }); } catch (e) { /* not produced */ }
  }
  if (!files.treefile) { self.postMessage({ type: 'error', text: 'IQ-TREE stopped without a tree (see the output log).' }); return; }
  self.postMessage({ type: 'done', status, ms, files });
};
