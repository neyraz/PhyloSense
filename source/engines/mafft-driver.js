/*
 * MAFFT in the browser: a JavaScript version of the parts of the `mafft` shell
 * script (v7.525) that the standard strategies use. Each step starts a fresh
 * instance of the WebAssembly module (built from mafft_wasm_main.c) and the
 * working files are copied from one step to the next, as in the script's
 * temporary folder.
 *
 * Works in a browser Web Worker and in Node.js:
 *   const r = await MafftDriver.align(createMAFFT, compiledWasmModule, fastaText,
 *                                     { strategy: 'auto', onLog: line => ... });
 *   r.alignment  -> aligned FASTA text (same format as `mafft` output)
 *   r.strategy   -> name of the strategy that was used
 */
(function (root) {
  'use strict';

  // Command lines copied from `bash -x mafft ...` traces of MAFFT 7.525 with
  // default settings. {it} = number of refinement iterations, {cycle} = tree rebuilding cycles.
  const TBFAST_TAIL = '-W 0.00001 -V -1.53 -s 0.0 -O -C 0 -b 62 -f -1.53 -Q 100.0 -h 0 -F -l 2.7 -X 0.1';
  const PAIR = {
    // --localpair  (L-INS-i)
    local: { pre: '-u 0.0 -l 2.7 -C 0 -b 62 -g -0.100 -f -2.00 -Q 100.0 -h 0.1 -L', tail: TBFAST_TAIL, dvtditrH: '0' },
    // --globalpair (G-INS-i); note: no -O in the tail
    global: { pre: '-u 0.0 -l 2.7 -C 0 -b 62 -g -0.10 -f -2.00 -Q 100.0 -h 0.1 -A',
              tail: '-W 0.00001 -V -1.53 -s 0.0 -C 0 -b 62 -f -1.53 -Q 100.0 -h 0 -F -l 2.7 -X 0.1', dvtditrH: '0' },
    // --genafpair  (E-INS-i)
    localgenaf: { pre: '-u 0.0 -l 2.7 -C 0 -b 62 -g 0.0 -f -2.00 -Q 100.0 -h 0.0 -O -6.00 -E -0.000 -N -Z',
                  tail: '-W 0.00001 -V -1.53 -s 0.0 -O -C 0 -b 62 -f -1.53 -Q 100.0 -h 0.000 -F -l 2.7 -X 0.1', dvtditrH: '0.000' },
  };
  const DVTDITR = (localparam, h, it) =>
    `-W 0.00001 -E 0.0 -s 0.0 -C 0 -t 0 -F ${localparam}-z 50 -b 62 -f -1.53 -Q 100.0 -h ${h} -I ${it} -X 0.1 -p BAATARI2 -K 0`;
  const DISTTBFAST = (cycle) => `-q 0 -E ${cycle} -V -1.53 -s 0.0 -W 6 -O -C 0-0 -b 62 -g 0 -f -1.53 -Q 100.0 -h 0 -F -X 0.1 -x 100`;

  const STRATEGIES = {
    linsi:  { label: 'L-INS-i', distance: 'local', iterate: 1000, cycle: 1 },
    ginsi:  { label: 'G-INS-i', distance: 'global', iterate: 1000, cycle: 1 },
    einsi:  { label: 'E-INS-i', distance: 'localgenaf', iterate: 1000, cycle: 1 },
    fftns2: { label: 'FFT-NS-2', distance: 'ktuples', iterate: 0, cycle: 2 },
    fftns1: { label: 'FFT-NS-1', distance: 'ktuples', iterate: 0, cycle: 1 },
    fftnsi: { label: 'FFT-NS-i', distance: 'ktuples', iterate: 1000, cycle: 2 },
  };
  const ITERATE_LIMIT = 16;               // the script caps iterations at 16 (default "BAATARI2" mode)
  const MAX_AUTO_SEQS = 20000;           // beyond this the script switches to memory-saving modes

  // Rules of `mafft --auto` (script lines ~1290-1340)
  function autoChoice(nseq, nlen) {
    if (nlen < 3000 && nseq < 100) return { label: 'L-INS-i', distance: 'local', iterate: 1000, cycle: 1 };
    if (nlen < 1000 && nseq < 200) return { label: 'L-INS-i (2 iterations)', distance: 'local', iterate: 2, cycle: 1 };
    if (nlen < 10000 && nseq < 500) return { label: 'FFT-NS-i (2 iterations)', distance: 'ktuples', iterate: 2, cycle: 2 };
    if (nseq < MAX_AUTO_SEQS) return { label: 'FFT-NS-2', distance: 'ktuples', iterate: 0, cycle: 2 };
    return null;
  }

  // Empty helper files the script creates in its temporary folder.
  const EMPTY_FILES = ['pre', 'hat3.seed', '_addfile', '_aamtx', '_subalignmentstable', '_guidetree', '_codonpos',
    '_codonscore', '_seedtablefile', '_lara.params', 'pdblist', 'ownlist', '_externalanchors'];

  // MAFFT writes progress to stderr, often as "\r 12 / 34" updates or long lines
  // without a newline. Collect it character by character: finished lines go to
  // onLog (keeping only the last "\r" segment, as a terminal shows it) and the
  // text being written goes to onProgress about five times a second.
  function makeStderr(onLog, onProgress) {
    let buf = [], lastEmit = 0;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    return (code) => {
      if (code === null || code === undefined) return;
      if (code === 10) {
        const s = buf.join(''); buf = [];
        const shown = s.split('\r').filter((x) => x.trim()).pop() || '';
        if (onLog) onLog(shown);
        return;
      }
      if (code === 13) { buf = []; return; }
      buf.push(String.fromCharCode(code));
      if (onProgress && now() - lastEmit > 200) {
        lastEmit = now();
        onProgress(buf.slice(-90).join('').trim());
      }
    };
  }

  async function runProgram(createMAFFT, wasmModule, files, program, stdinFile, stdoutFile, args, onLog, onProgress) {
    let mod;
    const print = (t) => onLog && onLog(t);
    mod = await createMAFFT({
      noInitialRun: true,
      print, printErr: print,
      stderr: makeStderr(onLog, onProgress),
      instantiateWasm(imports, done) {
        WebAssembly.instantiate(wasmModule, imports).then((inst) => done(inst, wasmModule));
        return {};
      },
    });
    mod.FS.mkdir('/work');
    mod.FS.chdir('/work');
    for (const [name, data] of files) mod.FS.writeFile(name, data);
    let status;
    try {
      status = mod.callMain([program, stdinFile, stdoutFile, ...args.split(/\s+/).filter(Boolean)]);
    } catch (e) {
      status = e && typeof e.status === 'number' ? e.status : -1;
      if (status === -1) print('MAFFT engine error: ' + (e && e.message || e));
    }
    const out = new Map();
    for (const name of mod.FS.readdir('/work')) {
      if (name === '.' || name === '..') continue;
      if (mod.FS.isFile(mod.FS.stat(name).mode)) out.set(name, mod.FS.readFile(name));
    }
    if (status !== 0) throw new Error(`MAFFT step "${program}" failed (exit code ${status})`);
    return out;
  }

  async function align(createMAFFT, wasmModule, inputText, options = {}) {
    const onLog = options.onLog || null;
    const onProgress = options.onProgress || null;
    const onStep = options.onStep || (() => {});
    const enc = new TextEncoder(), dec = new TextDecoder();
    // cat input | tr "\r" "\n" > infile ; echo "" >> infile
    let files = new Map([['infile', enc.encode(inputText.replace(/\r/g, '\n') + '\n')]]);
    for (const f of EMPTY_FILES) files.set(f, new Uint8Array(0));
    const run = async (program, stdinFile, stdoutFile, args) => {
      onStep(program);
      files = await runProgram(createMAFFT, wasmModule, files, program, stdinFile, stdoutFile, args, onLog, onProgress);
    };

    let choice, nseq = null, nlen = null;
    if (!options.strategy || options.strategy === 'auto') {
      await run('countlen', 'infile', 'size', '');
      const f = dec.decode(files.get('size') || new Uint8Array(0)).trim().split(/\s+/);
      nseq = parseInt(f[0], 10); nlen = parseInt(f[2], 10);
      if (!(nseq > 0)) throw new Error('No sequences found. Use FASTA format (lines starting with ">").');
      choice = autoChoice(nseq, nlen);
      if (!choice) throw new Error(`${nseq} sequences is too many for the browser version. Use native MAFFT.`);
    } else {
      choice = STRATEGIES[options.strategy];
      if (!choice) throw new Error('Unknown strategy: ' + options.strategy);
    }
    const iterate = Math.min(choice.iterate, ITERATE_LIMIT);

    if (choice.distance === 'ktuples') {
      await run('disttbfast', 'infile', 'pre', DISTTBFAST(choice.cycle));
      files.set('hat3', files.get('hat3.seed')); files.delete('hat3.seed');            // mv hat3.seed hat3
      if (iterate > 0) {
        await run('dndpre', 'pre', '/dev/null', '-y hat2 -b 62 -M 2 -C 0');
        await run('dvtditr', 'pre', '/dev/null', DVTDITR('', '0', iterate));
      }
    } else {
      const p = PAIR[choice.distance];
      await run('tbfast', 'infile', '/dev/null', `_ ${p.pre} _ -+ ${iterate} ${p.tail}`);
      if (iterate > 0) await run('dvtditr', 'pre', '/dev/null', DVTDITR('-l 2.7 ', p.dvtditrH, iterate));
    }
    await run('f2cl', 'pre', 'output', '-n -1 -f -l 60');
    return { alignment: dec.decode(files.get('output')), strategy: choice.label, nseq, nlen, iterate };
  }

  const api = { align, STRATEGIES, autoChoice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MafftDriver = api;
})(typeof self !== 'undefined' ? self : this);
