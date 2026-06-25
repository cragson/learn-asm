/*
 * learn-asm — WASM backend (main-thread proxy to the assembler Web Worker).
 * ------------------------------------------------------------------
 * The real Keystone (assembler) + Capstone (disassembler), compiled to
 * WebAssembly, run inside src/asm-worker.js — OFF the main thread — so parsing
 * the engine glue and compiling the WebAssembly can never freeze the UI. This
 * module is a thin async proxy: load() spawns the worker; assemble()/disasm()
 * post messages and return Promises. They power the "Machine code" panel
 * (real bytes + disassembly). Execution always uses the tested JS interpreter.
 *
 * Everything is served from the local vendor/ folder — no network at runtime.
 * If the worker can't start (e.g. file:// origin) or an engine fails to load,
 * the app simply falls back to the assembled-instruction view. No freeze, ever.
 */
(function (G) {
  'use strict';
  if (typeof window === 'undefined') return;   // browser-only; CLI tests use the JS backend
  var ASM = (G.ASM = G.ASM || {});
  var wasm = (ASM.wasm = ASM.wasm || {});
  wasm.ready = false;
  wasm.status = 'idle';
  wasm.log = [];
  wasm.mods = {};                 // intentionally empty: no main-thread modules, no WASM execution
  wasm.canEmulate = {};
  wasm.CONFIG = { base: 'vendor/', worker: 'src/asm-worker.js' };

  var worker = null, reqId = 0, pending = {};
  function note(s) { wasm.log.push(s); }

  wasm.load = function () {
    if (wasm._loading) return wasm._loading;
    wasm.status = 'loading';
    wasm._loading = new Promise(function (resolve) {
      var base, wurl;
      try { base = new URL(wasm.CONFIG.base, location.href).href; wurl = new URL(wasm.CONFIG.worker, location.href).href; }
      catch (e) { base = wasm.CONFIG.base; wurl = wasm.CONFIG.worker; }
      try { worker = new Worker(wurl); }
      catch (e) {
        note('worker create failed: ' + e); wasm.ready = false; wasm.status = 'unavailable';
        if (wasm.onstatus) wasm.onstatus(wasm); resolve(wasm); return;
      }
      worker.onmessage = function (e) {
        var m = e.data || {};
        if (m.type === 'ready') {
          wasm.ready = !!m.ks; wasm._hasCs = !!m.cs;
          wasm.status = wasm.ready ? 'ready' : 'unavailable';
          if (wasm.onstatus) wasm.onstatus(wasm);
          resolve(wasm);
        } else if (m.type === 'result') {
          var cb = pending[m.id];
          if (cb) { delete pending[m.id]; cb(m.result); }
        }
      };
      worker.onerror = function (ev) {
        note('worker error: ' + (ev && ev.message));
        if (!wasm.ready) { wasm.status = 'unavailable'; if (wasm.onstatus) wasm.onstatus(wasm); resolve(wasm); }
      };
      worker.postMessage({ type: 'init', base: base });
    });
    return wasm._loading;
  };

  function call(type, payload) {
    return new Promise(function (resolve) {
      if (!worker || !wasm.ready) { resolve(null); return; }
      var id = ++reqId; pending[id] = resolve;
      try { worker.postMessage(Object.assign({ type: type, id: id }, payload)); }
      catch (e) { delete pending[id]; resolve(null); }
    });
  }

  // async — return Promises (resolved by the worker)
  wasm.asmdis = function (arch, source, addr, base) { return call('asmdis', { arch: arch, source: source, addr: addr || 0, base: base || 0 }); };
  wasm.assemble = function (arch, source, addr) { return call('assemble', { arch: arch, source: source, addr: addr || 0 }); };
  wasm.disasm = function (arch, bytes, base) { return call('disasm', { arch: arch, bytes: bytes, base: base || 0 }); };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
