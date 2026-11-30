// ---- FastTree Web Worker (after shared.js and the Emscripten glue) ----
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'init') return handleInit(m);
  if (m.type !== 'run') return;
  const log = makeLogger();
  let mod;
  try {
    mod = await engineInstance(createFastTree, engine, { print: log.out, printErr: log.out, stderr: makeStderr(log.out, sendProgress) });
  } catch (e) { self.postMessage({ type: 'error', text: 'Could not start FastTree: ' + (e && e.message || e) }); return; }
  mod.FS.mkdir('/work');
  mod.FS.writeFile('/work/alignment.fasta', m.alignment);
  const t0 = performance.now();
  let status = 0;
  try { status = mod.callMain([...m.args, '-out', '/work/tree.nwk', '/work/alignment.fasta']); }
  catch (e) { if (e && e.name === 'ExitStatus') status = e.status; else { status = -1; log.out('Engine stopped: ' + (e && e.message || e)); } }
  const ms = performance.now() - t0;
  log.flush();
  let newick = null;
  try { newick = mod.FS.readFile('/work/tree.nwk', { encoding: 'utf8' }); } catch (e) { /* none */ }
  if (!newick || !newick.trim()) { self.postMessage({ type: 'error', text: 'FastTree stopped without a tree (see the output log).' }); return; }
  self.postMessage({ type: 'done', status, ms, newick });
};
