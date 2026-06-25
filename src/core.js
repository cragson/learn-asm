/*
 * learn-asm — engine core (JS interpreter backend)
 * ------------------------------------------------------------------
 * Defines the sandboxed virtual Machine plus shared helpers that every
 * architecture module relies on. Everything here is pure JavaScript and
 * runs identically in the browser (loaded via <script>) and under JXA /
 * Node for testing — there is NO use of eval, no DOM access, no network.
 *
 * Security model:
 *   - Register values and memory values are BigInt; memory is a single
 *     fixed-size Uint8Array (a "sandbox window"). Every memory access is
 *     bounds-checked against that window, so guest code can never touch
 *     real host memory.
 *   - Execution is metered: a hard instruction budget aborts runaway or
 *     infinite loops, so a buggy/malicious snippet can't hang the tab.
 *
 * The arch-module contract (the "frozen interface" the per-arch files
 * implement) is documented at the bottom of this file.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = (ASM.core = ASM.core || {});

  // ---- value helpers -------------------------------------------------
  function mask(bits) { return (1n << BigInt(bits)) - 1n; }
  function uval(v, bits) { return BigInt.asUintN(bits, BigInt(v)); }   // unsigned wrap
  function sval(v, bits) { return BigInt.asIntN(bits, BigInt(v)); }    // signed interp
  function signBit(v, bits) { return (uval(v, bits) >> BigInt(bits - 1)) & 1n; }

  // even parity of the low 8 bits (x86 PF)
  function parity8(v) {
    var x = Number(uval(v, 8)), p = 1;
    while (x) { p ^= 1; x &= x - 1; }
    return p; // 1 == even number of set bits
  }

  // signed-overflow predicates
  function addOverflow(a, b, res, bits) {
    var sa = signBit(a, bits), sb = signBit(b, bits), sr = signBit(res, bits);
    return sa === sb && sr !== sa ? 1 : 0;
  }
  function subOverflow(a, b, res, bits) {
    var sa = signBit(a, bits), sb = signBit(b, bits), sr = signBit(res, bits);
    return sa !== sb && sr !== sa ? 1 : 0;
  }

  core.mask = mask;
  core.uval = uval;
  core.sval = sval;
  core.signBit = signBit;
  core.parity8 = parity8;
  core.addOverflow = addOverflow;
  core.subOverflow = subOverflow;

  // simple deterministic PRNG (xorshift32) for reproducible ASLR demos
  function rng(seed) {
    var s = (seed >>> 0) || 0x9e3779b9;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s >>> 0;
    };
  }
  core.rng = rng;

  // ---- shared flag conventions --------------------------------------
  // x86 / x86-64 style EFLAGS: CF ZF SF OF PF (AF approximated)
  core.flags = {
    x86Add: function (m, a, b, bits, carryIn) {
      a = uval(a, bits); b = uval(b, bits);
      var full = a + b + BigInt(carryIn ? 1 : 0);
      var res = uval(full, bits);
      m.f.CF = full > mask(bits) ? 1 : 0;
      m.f.OF = addOverflow(a, b, res, bits);
      m.f.ZF = res === 0n ? 1 : 0;
      m.f.SF = Number(signBit(res, bits));
      m.f.PF = parity8(res);
      m.f.AF = Number(((a & 0xfn) + (b & 0xfn) + BigInt(carryIn ? 1 : 0)) > 0xfn);
      return res;
    },
    x86Sub: function (m, a, b, bits, borrowIn) {
      a = uval(a, bits); b = uval(b, bits);
      var bIn = BigInt(borrowIn ? 1 : 0);
      var res = uval(a - b - bIn, bits);
      m.f.CF = (a < b + bIn) ? 1 : 0;                 // borrow
      m.f.OF = subOverflow(a, b, res, bits);
      m.f.ZF = res === 0n ? 1 : 0;
      m.f.SF = Number(signBit(res, bits));
      m.f.PF = parity8(res);
      m.f.AF = Number((a & 0xfn) < ((b & 0xfn) + bIn));
      return res;
    },
    // logical result: clears CF/OF, sets ZF/SF/PF
    x86Logic: function (m, res, bits) {
      res = uval(res, bits);
      m.f.CF = 0; m.f.OF = 0;
      m.f.ZF = res === 0n ? 1 : 0;
      m.f.SF = Number(signBit(res, bits));
      m.f.PF = parity8(res);
      return res;
    },
    // ARM NZCV. On ADDS C = carry-out; on SUBS/CMP C = NOT borrow.
    armAdd: function (m, a, b, bits, carryIn) {
      a = uval(a, bits); b = uval(b, bits);
      var full = a + b + BigInt(carryIn ? 1 : 0);
      var res = uval(full, bits);
      m.f.C = full > mask(bits) ? 1 : 0;
      m.f.V = addOverflow(a, b, res, bits);
      m.f.Z = res === 0n ? 1 : 0;
      m.f.N = Number(signBit(res, bits));
      return res;
    },
    armSub: function (m, a, b, bits, carryIn) {
      // ARM SUB uses a + ~b + 1; with carryIn==1 it's plain subtract.
      a = uval(a, bits); b = uval(b, bits);
      var full = a + uval(~b, bits) + 1n;
      var res = uval(full, bits);
      m.f.C = full > mask(bits) ? 1 : 0;              // 1 == no borrow
      m.f.V = subOverflow(a, b, res, bits);
      m.f.Z = res === 0n ? 1 : 0;
      m.f.N = Number(signBit(res, bits));
      return res;
    },
    // PowerPC: cmp/cmpi sets CR0 {LT,GT,EQ,SO}; record-form ('.') sets CR0 vs 0.
    ppcCmp: function (m, a, b, bits, signed) {
      var av = signed ? sval(a, bits) : uval(a, bits);
      var bv = signed ? sval(b, bits) : uval(b, bits);
      m.f.LT = av < bv ? 1 : 0;
      m.f.GT = av > bv ? 1 : 0;
      m.f.EQ = av === bv ? 1 : 0;
      m.f.SO = 0;
    },
    ppcRecord: function (m, res, bits) {
      var v = sval(res, bits);
      m.f.LT = v < 0n ? 1 : 0;
      m.f.GT = v > 0n ? 1 : 0;
      m.f.EQ = v === 0n ? 1 : 0;
      m.f.SO = 0;
    }
  };

  // ---- errors --------------------------------------------------------
  function VMError(msg, kind) { this.message = msg; this.kind = kind || 'vm'; this.isVMError = true; }
  VMError.prototype.toString = function () { return this.message; };
  core.VMError = VMError;

  // ---- the Machine ---------------------------------------------------
  // opts: { memBase, memSize, codeBase, instrStride, maxSteps, little }
  function Machine(arch, opts) {
    opts = opts || {};
    this.arch = arch;
    this.bits = arch.bits;
    this.little = (opts.little != null) ? !!opts.little
      : (arch.endian ? arch.endian === 'little' : true);

    this.regs = new Map();                 // canonical name -> BigInt
    this.f = {};                           // flag fields (arch-specific subset)
    this.hi = 0n; this.lo = 0n;            // MIPS HI/LO

    this.memBase = (opts.memBase != null) ? opts.memBase : 0x10000;
    this.memSize = (opts.memSize != null) ? opts.memSize : 0x100000; // 1 MiB
    this.mem = new Uint8Array(this.memSize);
    this.dv = new DataView(this.mem.buffer);
    this.touched = new Set();              // byte offsets written (for UI diffing)

    this.codeBase = (opts.codeBase != null) ? opts.codeBase : 0x400000;
    this.stride = (opts.instrStride != null) ? opts.instrStride : 4;

    this.program = [];                     // [{addr,index,label?,mnem,ops,raw,line}]
    this.labels = new Map();               // label -> instruction index
    this.addrToIndex = new Map();          // code addr (Number) -> index

    this.pc = 0;                           // current instruction index
    this.branched = false;
    this.halted = false;
    this.steps = 0;
    this.maxSteps = opts.maxSteps != null ? opts.maxSteps : 2000000;
    this.error = null;
    this.RET_SENTINEL = uval(0xFFFFFFF0n, this.bits);
    this.output = [];                      // optional guest stdout
    this._winIndex = null;                 // CTF: instruction index whose execution == "pwned"
    this.reachedWin = false;               // CTF: tripped the moment control reaches _winIndex
  }

  Machine.prototype.reset = function () {
    this.regs = new Map();
    this.f = {};
    this.hi = 0n; this.lo = 0n;
    this.mem.fill(0);
    this.touched = new Set();
    this.pc = 0; this.branched = false; this.halted = false;
    this.steps = 0; this.error = null; this.output = []; this.reachedWin = false;
    if (this.arch.initRegs) this.arch.initRegs(this);
  };

  // register access (delegated to arch for sub-register aliasing)
  Machine.prototype.getReg = function (name) { return this.arch.readReg(this, name); };
  Machine.prototype.setReg = function (name, v) { return this.arch.writeReg(this, name, v); };
  // convenient aliases (arch exec handlers may use either spelling)
  Machine.prototype.readReg = function (name) { return this.arch.readReg(this, name); };
  Machine.prototype.writeReg = function (name, v) { return this.arch.writeReg(this, name, v); };
  // raw canonical access (used by arch readReg/writeReg implementations)
  Machine.prototype.rawGet = function (canon) { return this.regs.get(canon) || 0n; };
  Machine.prototype.rawSet = function (canon, v) { this.regs.set(canon, uval(v, this.bits)); };

  // ---- memory (bounds-checked sandbox window) -----------------------
  Machine.prototype._off = function (addr, bytes) {
    var a = Number(uval(addr, this.bits));
    var off = a - this.memBase;
    if (off < 0 || off + bytes > this.memSize) {
      throw new VMError('Memory access out of bounds at 0x' + a.toString(16) +
        ' (' + bytes + ' bytes). Sandbox window is 0x' + this.memBase.toString(16) +
        '..0x' + (this.memBase + this.memSize).toString(16) + '.', 'mem');
    }
    return off;
  };
  Machine.prototype.mrd = function (addr, bytes) {
    var off = this._off(addr, bytes), le = this.little;
    switch (bytes) {
      case 1: return BigInt(this.dv.getUint8(off));
      case 2: return BigInt(this.dv.getUint16(off, le));
      case 4: return BigInt(this.dv.getUint32(off, le));
      case 8: return this.dv.getBigUint64(off, le);
      default: {
        var v = 0n;
        for (var i = 0; i < bytes; i++) {
          var b = BigInt(this.mem[off + (le ? i : bytes - 1 - i)]);
          v |= b << BigInt(8 * i);
        }
        return v;
      }
    }
  };
  Machine.prototype.mwr = function (addr, bytes, val) {
    var off = this._off(addr, bytes), le = this.little;
    val = uval(val, bytes * 8);
    switch (bytes) {
      case 1: this.dv.setUint8(off, Number(val)); break;
      case 2: this.dv.setUint16(off, Number(val), le); break;
      case 4: this.dv.setUint32(off, Number(val), le); break;
      case 8: this.dv.setBigUint64(off, val, le); break;
      default:
        for (var i = 0; i < bytes; i++) {
          this.mem[off + (le ? i : bytes - 1 - i)] = Number((val >> BigInt(8 * i)) & 0xffn);
        }
    }
    for (var k = 0; k < bytes; k++) this.touched.add(off + k);
  };

  // ---- stack ---------------------------------------------------------
  Machine.prototype.sp = function () { return this.getReg(this.arch.cc.spReg); };
  Machine.prototype.setSp = function (v) { this.setReg(this.arch.cc.spReg, v); };
  Machine.prototype.push = function (val, bytes) {
    bytes = bytes || this.arch.cc.wordBytes;
    var s = uval(this.sp() - BigInt(bytes), this.bits);
    this.setSp(s); this.mwr(s, bytes, val);
  };
  Machine.prototype.pop = function (bytes) {
    bytes = bytes || this.arch.cc.wordBytes;
    var s = this.sp(); var v = this.mrd(s, bytes);
    this.setSp(uval(s + BigInt(bytes), this.bits));
    return v;
  };

  // ---- operands ------------------------------------------------------
  // op shapes: {t:'r',name} {t:'i',v:BigInt} {t:'l',name}
  //            {t:'m',base?,index?,scale?BigInt,disp?BigInt}
  Machine.prototype.ea = function (op) {
    var a = op.disp != null ? BigInt(op.disp) : 0n;
    if (op.base) a += this.getReg(op.base);
    if (op.index) a += this.getReg(op.index) * (op.scale != null ? BigInt(op.scale) : 1n);
    return uval(a, this.bits);
  };
  Machine.prototype.readOp = function (op, bytes) {
    switch (op.t) {
      case 'r': return this.getReg(op.name);
      case 'i': return BigInt(op.v);
      case 'm': return this.mrd(this.ea(op), bytes);
      case 'l': return BigInt(this.labels.has(op.name) ? this.codeAddrOfIndex(this.labels.get(op.name)) : 0);
      default: throw new VMError('cannot read operand of type ' + op.t);
    }
  };
  Machine.prototype.writeOp = function (op, bytes, val) {
    switch (op.t) {
      case 'r': return this.setReg(op.name, val);
      case 'm': return this.mwr(this.ea(op), bytes, val);
      default: throw new VMError('cannot write operand of type ' + op.t);
    }
  };

  // ---- control flow --------------------------------------------------
  Machine.prototype.codeAddrOfIndex = function (i) { return this.codeBase + i * this.stride; };
  Machine.prototype.branchToLabel = function (name) {
    if (!this.labels.has(name)) throw new VMError('unknown label "' + name + '"');
    this.pc = this.labels.get(name); this.branched = true;
  };
  Machine.prototype.branchToIndex = function (i) { this.pc = i; this.branched = true; };
  Machine.prototype.branchToAddr = function (addr) {
    addr = uval(addr, this.bits);
    if (addr === this.RET_SENTINEL) { this.halted = true; return; }
    var key = Number(addr);
    if (!this.addrToIndex.has(key)) {
      throw new VMError('return/jump to unmapped address 0x' + key.toString(16));
    }
    this.pc = this.addrToIndex.get(key); this.branched = true;
  };
  Machine.prototype.nextAddr = function () { return this.codeAddrOfIndex(this.pc + 1); };

  // ---- load a parsed program ----------------------------------------
  Machine.prototype.load = function (parsed) {
    this.program = parsed.program;
    this.labels = parsed.labels;
    this.addrToIndex = new Map();
    for (var i = 0; i < this.program.length; i++) {
      var ins = this.program[i];
      ins.index = i;
      ins.addr = this.codeAddrOfIndex(i);
      this.addrToIndex.set(ins.addr, i);
    }
  };

  // ---- execution -----------------------------------------------------
  Machine.prototype.stepOne = function () {
    if (this.halted) return false;
    if (this.pc < 0 || this.pc >= this.program.length) { this.halted = true; return false; }
    // CTF: the instant control arrives at the win target, it's pwned — stop before
    // executing it (win() may end in a halt, so a post-run pc check would miss it).
    if (this._winIndex != null && this.pc === this._winIndex) { this.reachedWin = true; this.halted = true; return false; }
    var ins = this.program[this.pc];
    this.branched = false;
    try {
      this.arch.exec(this, ins);
    } catch (e) {
      this.error = e.isVMError ? e.message : ('runtime error: ' + (e && e.message ? e.message : e));
      this.halted = true;
      return false;
    }
    this.steps++;
    if (!this.halted && !this.branched) this.pc++;
    if (this.steps > this.maxSteps) {
      this.error = 'instruction budget exceeded (' + this.maxSteps +
        ') — likely an infinite loop.';
      this.halted = true;
    }
    return !this.halted;
  };
  Machine.prototype.run = function () {
    while (!this.halted) { if (!this.stepOne()) break; }
    return !this.error;
  };

  ASM.core.Machine = Machine;

  /* ====================================================================
   * ARCH MODULE CONTRACT  (each src/arch/<id>.js sets ASM.arch.<id>)
   * --------------------------------------------------------------------
   * {
   *   id, name, bits, endian:'little'|'big',
   *   registers: [canonical names in display order],
   *   gpr:       [names valid as int args / scratch],
   *   flagsShown:[flag field names to show in UI],
   *   comment:   [chars that start a line comment],
   *   cc: {                       // calling convention
   *     argRegs:[...], retReg, retReg2?, spReg, wordBytes,
   *     returnVia:'stack'|'lr', lrReg?, stackAlign
   *   },
   *   initRegs(m),                // zero/init regs incl. sp set by runner
   *   readReg(m,name)->BigInt,    // sub-register aware
   *   writeReg(m,name,val),       // sub-register aware (zero/sign extend rules)
   *   parse(source)->{ ok, errors:[{line,msg}], program:[instr], labels:Map },
   *   exec(m, instr),             // run one instruction; use m.branch* for flow
   *   sample?: string,            // a tiny demo snippet
   *   syntax?: {...}              // highlight hints (keywords/registers/etc.)
   * }
   * Instruction objects produced by parse():
   *   { mnem:'add', ops:[op,...], raw:'add eax, ebx', line:Number }
   * ==================================================================== */
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
