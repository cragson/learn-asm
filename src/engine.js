/*
 * learn-asm — engine abstraction.
 * One interface, two backends:
 *   - 'js'   : the built-in sandboxed interpreter (always available, tested).
 *   - 'wasm' : real Keystone+Unicorn+Capstone compiled to WebAssembly,
 *              loaded from a CDN (high fidelity). Registered by wasm-backend.js
 *              as ASM.wasm when/if it loads.
 *
 * The UI only talks to ASM.engine; it never cares which backend ran.
 * Everything executes inside the user's browser tab — the server never runs
 * guest code.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core, runner = ASM.runner;
  var engine = (ASM.engine = ASM.engine || {});

  // Candidate architectures the WASM Unicorn build may emulate. Unicorn 2.x
  // (vendored) includes PowerPC, so all five are candidates; the wasm backend's
  // per-ISA runtime self-check has the final say (engine.wasmSupportsEmulation).
  var WASM_EMULATES = { x86: true, x64: true, arm: true, mips: true, ppc: true };

  engine.wasmReady = function () { return !!(ASM.wasm && ASM.wasm.ready); };
  // Execution always uses the tested JS interpreter. The WASM engines (Keystone +
  // Capstone, run in a Web Worker) only provide assembly + disassembly for the
  // Machine-code panel — there is no WASM CPU emulator, so this is always false
  // (the guard below keeps the abstraction intact if one were ever added).
  engine.wasmSupportsEmulation = function (archId) {
    if (!engine.wasmReady()) return false;
    if (!(ASM.wasm.mods && ASM.wasm.mods.uc)) return false;     // no WASM emulator present
    return !!(ASM.wasm.canEmulate && ASM.wasm.canEmulate[archId]);
  };

  // Resolve a requested mode to a concrete backend id for a given arch.
  // mode: 'auto' | 'js' | 'wasm'
  engine.resolve = function (archId, mode) {
    mode = mode || 'auto';
    if (mode === 'js') return 'js';
    if (mode === 'wasm') return engine.wasmSupportsEmulation(archId) ? 'wasm' : 'js';
    // auto: prefer high-fidelity WASM when it can emulate this arch
    return engine.wasmSupportsEmulation(archId) ? 'wasm' : 'js';
  };

  // Human-readable note about what will actually run.
  engine.describe = function (archId, mode) {
    var backend = engine.resolve(archId, mode);
    if (backend === 'wasm') return { backend: 'wasm', label: 'WASM (Unicorn) — high fidelity' };
    var why = '';
    if (mode === 'wasm' || mode === 'auto') {
      if (!engine.wasmReady()) why = ' (WASM not loaded)';
      else if (!WASM_EMULATES[archId]) why = ' (no WASM emulation for this ISA)';
    }
    return { backend: 'js', label: 'JS interpreter — sandboxed' + why };
  };

  // ---- JS backend debug session -------------------------------------
  function JsSession(arch, source, opts) {
    this.arch = arch;
    this.opts = opts || {};
    this.parsed = arch.parse(source);
    this.m = null;
    this.problem = null;
  }
  JsSession.prototype.assembled = function () { return this.parsed.ok; };
  JsSession.prototype.errors = function () { return this.parsed.errors; };
  JsSession.prototype.prepare = function (problem, testcase) {
    this.problem = problem;
    this.m = runner.setup(this.arch, this.parsed, testcase.args,
      Object.assign({ entry: problem.entry, cc: runner.resolveAbi(this.arch, problem.abi) }, this.opts));
    if (problem.ctf && this.parsed.labels && this.parsed.labels.has(problem.ctf.win)) {
      this.m._winIndex = this.parsed.labels.get(problem.ctf.win);   // CTF: light up "pwned" while stepping
    }
    return this;
  };
  JsSession.prototype.reachedWin = function () { return !!(this.m && this.m.reachedWin); };
  JsSession.prototype.pcIndex = function () { return this.m.pc; };
  JsSession.prototype.isHalted = function () { return this.m.halted; };
  JsSession.prototype.step = function () { return this.m.stepOne(); };
  JsSession.prototype.run = function () { return this.m.run(); };
  JsSession.prototype.snapshot = function () { return runner.snapshot(this.m); };
  JsSession.prototype.result = function () { return runner.readResult(this.m, this.arch, this.problem.ret); };
  JsSession.prototype.currentLine = function () {
    var ins = this.m.program[this.m.pc];
    return ins ? ins.line : null;
  };
  JsSession.prototype.disasm = function () {
    return this.parsed.program.map(function (i) {
      return { addr: i.addr, index: i.index, line: i.line, text: i.raw };
    });
  };
  // read a span of sandbox memory as bytes (for the hex view)
  JsSession.prototype.memBytes = function (addr, len) {
    var out = [];
    for (var i = 0; i < len; i++) {
      var a = addr + i, off = a - this.m.memBase;
      out.push((off >= 0 && off < this.m.memSize) ? this.m.mem[off] : null);
    }
    return out;
  };
  JsSession.prototype.stackInfo = function () {
    return {
      sp: Number(this.m.sp()),
      top: this.m.memBase + this.m.memSize - 0x400,
      wordBytes: this.arch.cc.wordBytes,
      little: this.m.little
    };
  };
  JsSession.prototype.argMeta = function () { return this.m._argMeta || []; };
  JsSession.prototype.engineId = function () { return 'js'; };

  // ---- session factory ----------------------------------------------
  // Returns a session object that conforms to the interface above,
  // choosing the backend per the requested mode.
  engine.createSession = function (archId, source, opts, mode) {
    var arch = ASM.arch[archId];
    if (!arch) throw new core.VMError('unknown architecture "' + archId + '"');
    var backend = engine.resolve(archId, mode);
    if (backend === 'wasm' && ASM.wasm && ASM.wasm.createSession) {
      return ASM.wasm.createSession(arch, source, opts);
    }
    return new JsSession(arch, source, opts);
  };

  // ---- run all tests for a problem (used by the "Run / Check" button)
  // returns { assembled, errors?, results:[{args,expected,got,pass,error,steps}],
  //           passed, passCount, total, backend }
  engine.runAll = function (archId, source, problem, opts, mode) {
    var arch = ASM.arch[archId];
    if (!arch) return { assembled: false, errors: [{ line: 0, msg: 'unknown arch' }], results: [] };
    var backend = engine.resolve(archId, mode);
    if (backend === 'wasm' && ASM.wasm && ASM.wasm.runAll) {
      var w = ASM.wasm.runAll(arch, source, problem, opts);
      w.backend = 'wasm';
      return w;
    }
    var r = runner.runAll(arch, source, problem, opts);
    r.backend = 'js';
    return r;
  };

  engine.JsSession = JsSession;
  engine.WASM_EMULATES = WASM_EMULATES;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
