// ---- shared by the engine Web Workers ----
// Unpack the gzip-compressed WebAssembly engine and compile it once.
async function loadEngine(gz) {
  const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  const t0 = performance.now();
  const compiled = await WebAssembly.compile(bytes);
  return { compiled, ms: performance.now() - t0, size: bytes.byteLength };
}
// Send output lines to the page a few times per second.
function makeLogger() {
  const lines = []; let last = 0;
  const flush = () => { if (lines.length) { self.postMessage({ type: 'log', text: lines.join('\n') }); lines.length = 0; } };
  const out = (t) => { lines.push(t); const now = performance.now(); if (now - last > 150) { last = now; flush(); } };
  return { out, flush };
}
// Character-level stderr: finished lines go to the log; progress lines (ended by a carriage
// return, rewritten in place) go to progress, a few times per second.
function makeStderr(log, progress) {
  let buf = [], last = 0;
  return (code) => {
    if (code === null || code === undefined) return;
    if (code === 10) { const s = buf.join(''); buf = []; const shown = s.split('\r').filter((x) => x.trim()).pop() || ''; log(shown); return; }
    if (code === 13) {
      const s = buf.join('').trim(); buf = [];
      const now = performance.now();
      if (s && now - last > 200) { last = now; progress(s.slice(-120)); }
      return;
    }
    buf.push(String.fromCharCode(code));
  };
}
function engineInstance(factory, engine, extra) {
  return factory(Object.assign({
    noInitialRun: true,
    instantiateWasm(imports, done) { WebAssembly.instantiate(engine.compiled, imports).then((i) => done(i, engine.compiled)); return {}; },
  }, extra));
}
let engine = null;
async function handleInit(m) {
  try { engine = await loadEngine(m.gz); self.postMessage({ type: 'ready', ms: engine.ms, size: engine.size }); }
  catch (e) { self.postMessage({ type: 'fatal', text: String(e && e.message || e) }); }
}
const sendProgress = (text) => self.postMessage({ type: 'progress', text });
