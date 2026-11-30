// ---- MAFFT Web Worker (after shared.js, the Emscripten glue and mafft-driver.js) ----
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'init') return handleInit(m);
  if (m.type !== 'run') return;
  const log = makeLogger();
  let lastProgress = 0;
  const t0 = performance.now();
  try {
    const r = await MafftDriver.align(createMAFFT, engine.compiled, m.fasta, {
      strategy: m.strategy,
      onLog: log.out,
      onStep: (program) => { log.flush(); self.postMessage({ type: 'step', program }); },
      onProgress: (text) => { const now = performance.now(); if (now - lastProgress > 250) { lastProgress = now; sendProgress(text); } },
    });
    log.flush();
    self.postMessage({ type: 'done', alignment: r.alignment, strategy: r.strategy, ms: performance.now() - t0 });
  } catch (e) {
    log.flush();
    self.postMessage({ type: 'error', text: String(e && e.message || e) });
  }
};
