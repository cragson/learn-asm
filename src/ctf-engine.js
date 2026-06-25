/*
 * ctf-engine.js — app-facing proxy to the Tier-2 CTF runtime (Pyodide + Unicorn),
 * which lives in a Web Worker (src/ctf-pwn-worker.js). Loaded lazily: the ~20 MB of
 * Pyodide + Unicorn only download when the user actually opens a real-binary CTF.
 *
 *   ASM.ctfpwn.load()                 -> Promise (resolves when the engine is ready)
 *   ASM.ctfpwn.runExploit(asset, py)  -> Promise<{ stdout, error }>
 *   ASM.ctfpwn.ready                  -> bool
 */
(function (G) {
  'use strict';
  if (typeof G.window === 'undefined' && typeof window === 'undefined') return; // browser-only
  var ASM = (G.ASM = G.ASM || {});
  var engine = (ASM.ctfpwn = ASM.ctfpwn || {});
  var worker = null, readyP = null, nextId = 1, pending = {};
  engine.ready = false;

  engine.load = function () {
    if (readyP) return readyP;
    readyP = new Promise(function (resolve, reject) {
      var v = Date.now();                                  // cache-bust: workers/pwnlite cache stubbornly
      try { worker = new Worker(new URL('src/ctf-pwn-worker.js?v=' + v, location.href)); }
      catch (e) { reject(e); return; }
      worker.onmessage = function (e) {
        var m = e.data || {};
        if (m.type === 'ready') { engine.ready = true; resolve(true); }
        else if (m.type === 'error') { reject(new Error(m.error || 'engine init failed')); }
        else if (m.type === 'exresult' || m.type === 'resetdone') { var cb = pending[m.id]; delete pending[m.id]; if (cb) cb(m); }
      };
      worker.onerror = function (ev) { reject(new Error('worker: ' + (ev && ev.message ? ev.message : ev))); };
      worker.postMessage({
        type: 'init',
        v: v,
        base: new URL('vendor/', location.href).href,
        pyurl: new URL('vendor/pyodide/', location.href).href,
        pwnliteUrl: new URL('tools/pwnlite.py', location.href).href
      });
    });
    return readyP;
  };

  engine.runExploit = function (asset, script, flag, randomize, fs, cwd, kernel) {
    return new Promise(function (resolve) {
      if (!worker) { resolve({ stdout: '', error: 'engine not loaded' }); return; }
      var id = nextId++;
      pending[id] = function (m) { resolve({ stdout: m.stdout || '', error: m.error || null }); };
      worker.postMessage({ type: 'exploit', id: id, script: script, asset: asset, flag: flag, randomize: randomize, fs: fs, cwd: cwd, kernel: kernel });
    });
  };

  // Reboot the target session: drop the kernel tube + clear the interpreter globals (no Pyodide reload)
  engine.resetTarget = function () {
    return new Promise(function (resolve) {
      if (!worker || !engine.ready) { resolve(false); return; }
      var id = nextId++;
      pending[id] = function () { resolve(true); };
      worker.postMessage({ type: 'reset', id: id });
    });
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
