/*
 * learn-asm — runner / test harness (engine-agnostic glue)
 * ------------------------------------------------------------------
 * Sets up a function call per the architecture's calling convention,
 * runs the JS-backend Machine, reads the return value and compares it
 * with the expected result for each test case.
 *
 * Compile-option toggles that actually change behaviour live here:
 *   aslr    -> randomizes stack base + data base (visible addresses move)
 *   pie     -> randomizes code base (instruction addresses move)
 *   canary  -> a guard word is planted + verified (stack-smash demo)
 *   endian  -> overrides byte order for bi-endian ISAs (arm/mips/ppc)
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core;
  var runner = (ASM.runner = ASM.runner || {});
  var uval = core.uval, sval = core.sval;

  var CANARY = 0xDEADC0DEn;

  // Named calling conventions a problem can opt into via `abi:'<name>'` (instead
  // of the ISA default). These let exercises teach platform ABIs — currently the
  // Windows family (x86/x64). `calleeClean` ABIs require the callee to pop its
  // stack arguments (`ret N`); we verify that after the run.
  var ABIS = {
    win64:    { argRegs: ['rcx', 'rdx', 'r8', 'r9'], retReg: 'rax', spReg: 'rsp', wordBytes: 8, returnVia: 'stack', stackAlign: 16, shadow: 32, calleeClean: false },
    stdcall:  { argRegs: [], retReg: 'eax', spReg: 'esp', wordBytes: 4, returnVia: 'stack', stackAlign: 4, calleeClean: true },
    fastcall: { argRegs: ['ecx', 'edx'], retReg: 'eax', spReg: 'esp', wordBytes: 4, returnVia: 'stack', stackAlign: 4, calleeClean: true },
    thiscall: { argRegs: ['ecx'], retReg: 'eax', spReg: 'esp', wordBytes: 4, returnVia: 'stack', stackAlign: 4, calleeClean: true }
  };
  function resolveAbi(arch, abiName) { return (abiName && ABIS[abiName]) ? ABIS[abiName] : arch.cc; }
  runner.ABIS = ABIS;
  runner.resolveAbi = resolveAbi;

  // Normalize one argument descriptor into {kind, ...}
  // accepts: number|bigint (scalar) | {arr:[...],elem?} | {str:'...'} | {ptr:addr}
  function normArg(a) {
    if (a && typeof a === 'object' && !Array.isArray(a)) {
      if ('arr' in a) return { kind: 'arr', values: a.arr.map(BigInt), elem: a.elem || 4, signed: a.signed !== false };
      if ('str' in a) return { kind: 'str', value: String(a.str) };
      if ('ptr' in a) return { kind: 'scalar', value: BigInt(a.ptr) };
      if ('val' in a) return { kind: 'scalar', value: BigInt(a.val), signed: a.signed !== false };
    }
    return { kind: 'scalar', value: BigInt(a), signed: true };
  }

  // build a machine + place args per calling convention
  function setup(arch, parsed, args, opts) {
    opts = opts || {};
    var cc = opts.cc || arch.cc;            // per-problem ABI override (or ISA default)
    var bits = arch.bits, wb = cc.wordBytes;
    var rand = core.rng(opts.seed || 0x1234);

    var memBase = 0x10000, memSize = 0x100000;
    var codeBase = 0x400000;
    if (opts.pie) codeBase = 0x550000 + ((rand() % 0x400) * 0x1000);

    var m = new core.Machine(arch, {
      memBase: memBase, memSize: memSize, codeBase: codeBase,
      instrStride: 4, maxSteps: opts.maxSteps || 2000000,
      little: (opts.endian ? opts.endian === 'little' : undefined)
    });
    m.reset();
    m.load(parsed);

    // data region grows up from just above base; stack grows down from top
    var dataBase = memBase + 0x2000;
    var stackTop = memBase + memSize - 0x400;
    if (opts.aslr) {
      dataBase += (rand() % 0x40) * 16;
      stackTop -= (rand() % 0x80) * 16;
    }
    stackTop &= ~0xf;                       // 16-byte align
    var dataPtr = dataBase;

    function place(bytesArr) {              // write raw bytes, return pointer, advance
      var p = dataPtr;
      for (var i = 0; i < bytesArr.length; i++) m.mwr(p + i, 1, BigInt(bytesArr[i]));
      dataPtr += bytesArr.length;
      dataPtr = (dataPtr + 7) & ~7;         // keep 8-aligned
      return p;
    }

    var norm = (args || []).map(normArg);
    var argVals = [];                       // BigInt values to pass (scalars/pointers)
    var meta = [];                          // for UI: describe each arg
    norm.forEach(function (a) {
      if (a.kind === 'scalar') {
        var v = a.signed ? sval(a.value, bits) : uval(a.value, bits);
        argVals.push(uval(v, bits));
        meta.push({ kind: 'scalar', value: a.value });
      } else if (a.kind === 'arr') {
        var bytes = [];
        a.values.forEach(function (val) {
          var u = uval(val, a.elem * 8);
          for (var i = 0; i < a.elem; i++) {
            // honour machine endianness when laying out array elements
            var shift = m.little ? i : (a.elem - 1 - i);
            bytes.push(Number((u >> BigInt(8 * shift)) & 0xffn));
          }
        });
        var ptr = place(bytes);
        argVals.push(BigInt(ptr));
        meta.push({ kind: 'arr', ptr: ptr, n: a.values.length, elem: a.elem });
      } else if (a.kind === 'str') {
        var bs = [];
        for (var i = 0; i < a.value.length; i++) bs.push(a.value.charCodeAt(i) & 0xff);
        bs.push(0);
        var sp = place(bs);
        argVals.push(BigInt(sp));
        meta.push({ kind: 'str', ptr: sp, value: a.value });
      }
    });

    // set stack pointer
    m.setReg(cc.spReg, BigInt(stackTop));

    // distribute args: registers first, overflow on stack
    var regN = Math.min(argVals.length, cc.argRegs.length);
    for (var i = 0; i < regN; i++) m.setReg(cc.argRegs[i], argVals[i]);
    var overflow = argVals.slice(regN);

    // optional stack canary just below the current stack top
    var canaryAddr = null;
    if (opts.canary) {
      m.push(CANARY, wb);
      canaryAddr = Number(m.sp());
    }

    // sp the caller "owns": a callee-cleanup ABI must restore esp to exactly here
    m._abiReturnSp = m.sp();
    if (cc.returnVia === 'stack') {
      // cdecl / SysV / Windows: push overflow args right-to-left, then return addr
      for (var k = overflow.length - 1; k >= 0; k--) m.push(overflow[k], wb);
      if (cc.shadow) m.setReg(cc.spReg, uval(m.sp() - BigInt(cc.shadow), bits)); // Win64 32-byte shadow space
      m.push(m.RET_SENTINEL, wb);            // simulated "call" pushes return address
    } else {
      // lr / link-register ABIs: overflow args on stack, return addr in link reg
      for (var k2 = overflow.length - 1; k2 >= 0; k2--) m.push(overflow[k2], wb);
      m.setReg(cc.lrReg, m.RET_SENTINEL);
    }
    m._cc = cc;

    // entry point
    var entry = 0;
    if (parsed.labels && opts.entry && parsed.labels.has(opts.entry)) entry = parsed.labels.get(opts.entry);
    m.pc = entry;

    m._argMeta = meta;
    m._canaryAddr = canaryAddr;
    m._regSnapshotBase = new Map(m.regs);  // for "changed" diffing in UI
    return m;
  }

  function readResult(m, arch, ret) {
    ret = ret || { signed: true, bytes: 4 };
    var raw = m.getReg((m._cc || arch.cc).retReg);
    var bits = ret.bytes * 8;
    return ret.signed ? sval(raw, bits) : uval(raw, bits);
  }

  function checkCanary(m) {
    if (m._canaryAddr == null) return { ok: true };
    var v = m.mrd(m._canaryAddr, m.arch.cc.wordBytes);
    return { ok: v === uval(CANARY, m.bits), present: true, value: v };
  }

  // Run a single test case end-to-end.
  // problem: { entry?, ret:{signed,bytes} }
  // Read `bytes.length` bytes from the memory pointed to by argument `out.arg`
  // and compare with the expected bytes (for in-place / output-buffer exercises).
  function checkOutMem(m, out) {
    var meta = (m._argMeta || [])[out.arg];
    if (!meta || meta.ptr == null) return { ok: false, got: [], expected: out.words || out.bytes || [], words: !!out.words };
    if (out.words) {                       // multi-word output (endianness-aware via m.mrd)
      var elem = out.elem || 4;
      var ew = out.words.map(function (w) { return uval(w, elem * 8); });
      var gw = [];
      for (var i = 0; i < ew.length; i++) { try { gw.push(m.mrd(meta.ptr + i * elem, elem)); } catch (e) { gw.push(null); } }
      var okw = gw.length === ew.length && gw.every(function (w, i) { return w === ew[i]; });
      return { ok: okw, got: gw, expected: ew, words: true };
    }
    var exp = (out.bytes || []).map(Number);
    var got = [];
    for (var j = 0; j < exp.length; j++) {
      try { got.push(Number(m.mrd(meta.ptr + j, 1))); } catch (e) { got.push(null); }
    }
    var ok = got.length === exp.length && got.every(function (b, i) { return b === exp[i]; });
    return { ok: ok, got: got, expected: exp, words: false };
  }

  function runCase(arch, parsed, problem, testcase, opts) {
    opts = opts || {};
    var cc = opts.cc || resolveAbi(arch, problem.abi);
    var m = setup(arch, parsed, testcase.args, Object.assign({}, opts, { entry: problem.entry, cc: cc }));
    if (problem.ctf && parsed.labels && parsed.labels.has(problem.ctf.win)) m._winIndex = parsed.labels.get(problem.ctf.win);
    m.run();
    var res = { steps: m.steps, error: m.error, machine: m };
    // CTF: success = control reached the win target (an error before that = failed exploit)
    if (problem.ctf) { res.reachedWin = !!m.reachedWin; res.pass = !!m.reachedWin && !m.error; return res; }
    if (m.error) { res.pass = false; return res; }
    var can = checkCanary(m);
    var pass = (can.ok !== false);
    // a test checks a return value (`expected`) and/or output memory (`out`)
    if (testcase.expected != null) {
      res.got = readResult(m, arch, problem.ret);
      res.expected = BigInt(testcase.expected);
      if (res.got !== res.expected) pass = false;
    }
    if (testcase.out) {
      var mem = checkOutMem(m, testcase.out);
      res.outGot = mem.got; res.outExpected = mem.expected;
      if (!mem.ok) pass = false;
    }
    // callee-cleanup ABIs (stdcall/fastcall/thiscall): the callee must pop its
    // stack arguments (`ret N`) — verify the stack pointer was restored.
    if (pass && cc.calleeClean && m.getReg(cc.spReg) !== m._abiReturnSp) {
      pass = false;
      res.error = 'stack not cleaned: the ' + (problem.abi || '') + ' convention requires the callee to pop its stack arguments (use `ret N`)';
    }
    res.canary = can;
    res.pass = pass;
    if (!can.ok) res.error = 'stack canary corrupted — buffer overflow detected';
    return res;
  }

  // Assemble + run every test case for a problem; returns a report.
  function runAll(arch, source, problem, opts) {
    var parsed = arch.parse(source);
    if (!parsed.ok) {
      return { assembled: false, errors: parsed.errors, results: [] };
    }
    var results = (problem.tests || []).map(function (tc) {
      var r = runCase(arch, parsed, problem, tc, opts);
      return {
        args: tc.args, expected: tc.expected != null ? BigInt(tc.expected) : null,
        got: r.got, pass: r.pass, error: r.error, steps: r.steps,
        out: tc.out ? { got: r.outGot, expected: r.outExpected, words: !!tc.out.words } : null,
        reachedWin: r.reachedWin
      };
    });
    return {
      assembled: true, parsed: parsed, results: results,
      passed: results.every(function (r) { return r.pass; }),
      passCount: results.filter(function (r) { return r.pass; }).length,
      total: results.length
    };
  }

  // Snapshot of state for the debugger UI.
  function snapshot(m) {
    var regs = {};
    m.arch.registers.forEach(function (name) {
      var v = m.getReg(name);
      regs[name] = {
        hex: '0x' + uval(v, m.bits).toString(16).padStart(m.bits / 4, '0'),
        dec: sval(v, m.bits).toString(),
        changed: m._regSnapshotBase && m._regSnapshotBase.get(name) !== m.regs.get(name)
      };
    });
    var flags = {};
    (m.arch.flagsShown || []).forEach(function (fn) { flags[fn] = m.f[fn] | 0; });
    return {
      regs: regs, flags: flags, pc: m.pc, steps: m.steps,
      halted: m.halted, error: m.error,
      addr: m.program[m.pc] ? '0x' + m.program[m.pc].addr.toString(16) : null,
      line: m.program[m.pc] ? m.program[m.pc].line : null
    };
  }

  runner.setup = setup;
  runner.readResult = readResult;
  runner.runCase = runCase;
  runner.runAll = runAll;
  runner.snapshot = snapshot;
  runner.CANARY = CANARY;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
