/*
 * learn-asm — PowerPC (32-bit) JS backend.
 * Mirrors the x86-64 reference module. Big-endian, link-register ABI.
 * Curated-but-real instruction subset (see OPS below).
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core;
  var uval = core.uval, sval = core.sval, mask = core.mask;

  var BITS = 32;

  // ---- register model -----------------------------------------------
  var CANON = [];
  for (var i = 0; i < 32; i++) CANON.push('r' + i);
  CANON.push('lr');

  var REGSET = {};
  CANON.forEach(function (r) { REGSET[r] = BITS; });

  function isReg(t) {
    t = (t || '').toLowerCase();
    return Object.prototype.hasOwnProperty.call(REGSET, t) || t === 'sp';
  }

  function normRegName(name) {
    name = name.toLowerCase();
    if (name === 'sp') return 'r1';
    return name;
  }

  // ---- immediate / operand parsing ----------------------------------
  function parseImm(t) {
    t = t.trim(); var neg = false;
    if (t[0] === '+') t = t.slice(1); else if (t[0] === '-') { neg = true; t = t.slice(1); }
    var ch = t.match(/^'(\\?.)'$/), v;
    if (ch) v = BigInt(charCode(ch[1]));
    else if (/^0x[0-9a-f]+$/i.test(t)) v = BigInt(t);
    else if (/^0b[01]+$/i.test(t)) v = BigInt(t);
    else if (/^[0-9]+$/.test(t)) v = BigInt(t);
    else throw new core.VMError('bad immediate "' + t + '"');
    return neg ? -v : v;
  }
  function charCode(s) {
    if (s[0] === '\\') return { n: 10, t: 9, '0': 0, r: 13, '\\': 92, "'": 39 }[s[1]] || s.charCodeAt(1);
    return s.charCodeAt(0);
  }

  // PowerPC memory operand: D(rA)  e.g.  8(r4)  or  -4(r3)
  function parseMem(text) {
    var mm = text.match(/^([+\-]?(?:0x[0-9a-f]+|0b[01]+|[0-9]+))?\s*\(\s*([A-Za-z0-9]+)\s*\)$/i);
    if (!mm) throw new core.VMError('bad memory operand "' + text + '"');
    var disp = mm[1] != null && mm[1] !== '' ? parseImm(mm[1]) : 0n;
    var base = normRegName(mm[2]);
    if (!isReg(base)) throw new core.VMError('bad base register "' + mm[2] + '"');
    return { t: 'm', base: base, index: null, scale: 1n, disp: disp, size: 4 };
  }

  function parseOperand(text) {
    var t = text.trim();
    if (/\(/.test(t)) return parseMem(t);
    if (isReg(t)) return { t: 'r', name: normRegName(t) };
    if (/^[+\-]?(0x[0-9a-f]+|0b[01]+|[0-9]+|'.')/i.test(t)) return { t: 'i', v: parseImm(t) };
    return { t: 'l', name: t };
  }

  function splitOperands(s) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === '(') depth++; else if (c === ')') depth--;
      if (c === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += c;
    }
    if (cur.trim()) out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function stripComment(line) {
    var out = '', inStr = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === "'") inStr = !inStr;
      if (!inStr && c === '#') break;
      out += c;
    }
    return out;
  }

  function parse(source) {
    var lines = source.split(/\r?\n/);
    var program = [], labels = new Map(), errors = [];
    lines.forEach(function (raw, idx) {
      var line = stripComment(raw).trim();
      if (!line) return;
      while (true) {
        var ml = line.match(/^([A-Za-z_.$][\w.$]*)\s*:\s*(.*)$/);
        if (ml) { labels.set(ml[1], program.length); line = ml[2].trim(); if (!line) return; }
        else break;
      }
      if (line[0] === '.') return; // ignore directives in this teaching subset
      var sp = line.search(/\s/);
      var mnem, rest;
      if (sp < 0) { mnem = line; rest = ''; } else { mnem = line.slice(0, sp); rest = line.slice(sp + 1).trim(); }
      try {
        var ops = rest ? splitOperands(rest).map(parseOperand) : [];
        program.push({ mnem: mnem.toLowerCase(), ops: ops, raw: raw.trim(), line: idx + 1 });
      } catch (e) {
        errors.push({ line: idx + 1, msg: e.message || String(e) });
      }
    });
    return { ok: errors.length === 0, errors: errors, program: program, labels: labels };
  }

  // ---- register read/write ------------------------------------------
  function readReg(m, name) {
    name = normRegName(name);
    return uval(m.rawGet(name), BITS);
  }
  function writeReg(m, name, val) {
    name = normRegName(name);
    m.rawSet(name, uval(val, BITS));
  }

  function initRegs(m) { CANON.forEach(function (r) { m.regs.set(r, 0n); }); }

  // ---- condition tests from CR0 -------------------------------------
  function cond(m, cc) {
    var f = m.f;
    switch (cc) {
      case 'eq': return f.EQ === 1;
      case 'ne': return f.EQ === 0;
      case 'lt': return f.LT === 1;
      case 'gt': return f.GT === 1;
      case 'le': return f.LT === 1 || f.EQ === 1;
      case 'ge': return f.GT === 1 || f.EQ === 1;
      default: return null;
    }
  }

  // strip an optional leading "cr0," operand from a branch/compare op list
  function dropCr(ops) {
    if (ops.length && ops[0].t === 'l' && /^cr[0-7]$/i.test(ops[0].name)) return ops.slice(1);
    return ops;
  }

  function rd(m, op) { return uval(m.readOp(op, 4), BITS); }

  // ---- execution ----------------------------------------------------
  var OPS = {
    nop: function () {},

    li: function (m, ins) { m.writeReg(ins.ops[0].name, uval(ins.ops[1].v, BITS)); },
    lis: function (m, ins) { m.writeReg(ins.ops[0].name, uval(ins.ops[1].v << 16n, BITS)); },
    mr: function (m, ins) { m.writeReg(ins.ops[0].name, rd(m, ins.ops[1])); },

    add: arith3(function (a, b) { return a + b; }),
    addi: function (m, ins) {
      var a = ins.ops[1].name === 'r0' ? 0n : rd(m, ins.ops[1]);
      m.writeReg(ins.ops[0].name, uval(a + ins.ops[2].v, BITS));
    },
    subf: arith3(function (a, b) { return b - a; }),            // rD = rB - rA
    neg: function (m, ins) {
      var v = uval(-rd(m, ins.ops[1]), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    },
    mullw: arith3(function (a, b) { return a * b; }),
    divw: function (m, ins) {
      var a = sval(rd(m, ins.ops[1]), BITS), b = sval(rd(m, ins.ops[2]), BITS);
      if (b === 0n) throw new core.VMError('division by zero');
      var q = uval(a / b, BITS);
      m.writeReg(ins.ops[0].name, q);
      if (ins._rec) core.flags.ppcRecord(m, q, BITS);
    },

    and: arith3(function (a, b) { return a & b; }),
    or: arith3(function (a, b) { return a | b; }),
    xor: arith3(function (a, b) { return a ^ b; }),
    nand: arith3(function (a, b) { return ~(a & b); }),
    nor: arith3(function (a, b) { return ~(a | b); }),
    andi: logImm(function (a, b) { return a & b; }, true),     // andi. always records
    ori: logImm(function (a, b) { return a | b; }, false),
    xori: logImm(function (a, b) { return a ^ b; }, false),

    slw: arith3(function (a, b) { return a << (b & 31n); }),
    srw: arith3(function (a, b) { return a >> (b & 31n); }),    // logical (a is unsigned)
    sraw: function (m, ins) {
      var a = sval(rd(m, ins.ops[1]), BITS);
      var sh = rd(m, ins.ops[2]) & 31n;
      var v = uval(a >> sh, BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    },
    slwi: function (m, ins) {
      var v = uval(rd(m, ins.ops[1]) << (ins.ops[2].v & 31n), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    },
    srwi: function (m, ins) {
      var v = uval(rd(m, ins.ops[1]) >> (ins.ops[2].v & 31n), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    },
    srawi: function (m, ins) {
      var a = sval(rd(m, ins.ops[1]), BITS);
      var v = uval(a >> (ins.ops[2].v & 31n), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    },

    cmpw: function (m, ins) { var o = dropCr(ins.ops); core.flags.ppcCmp(m, rd(m, o[0]), rd(m, o[1]), BITS, true); },
    cmpwi: function (m, ins) { var o = dropCr(ins.ops); core.flags.ppcCmp(m, rd(m, o[0]), o[1].v, BITS, true); },
    cmplw: function (m, ins) { var o = dropCr(ins.ops); core.flags.ppcCmp(m, rd(m, o[0]), rd(m, o[1]), BITS, false); },
    cmplwi: function (m, ins) { var o = dropCr(ins.ops); core.flags.ppcCmp(m, rd(m, o[0]), o[1].v, BITS, false); },

    // memory
    lwz: function (m, ins) { m.writeReg(ins.ops[0].name, m.mrd(m.ea(ins.ops[1]), 4)); },
    stw: function (m, ins) { m.mwr(m.ea(ins.ops[1]), 4, rd(m, ins.ops[0])); },
    lbz: function (m, ins) { m.writeReg(ins.ops[0].name, m.mrd(m.ea(ins.ops[1]), 1)); },
    stb: function (m, ins) { m.mwr(m.ea(ins.ops[1]), 1, rd(m, ins.ops[0]) & 0xffn); },
    lwzx: function (m, ins) {
      var addr = uval(rd(m, ins.ops[1]) + rd(m, ins.ops[2]), BITS);
      m.writeReg(ins.ops[0].name, m.mrd(addr, 4));
    },
    lbzx: function (m, ins) {
      var addr = uval(rd(m, ins.ops[1]) + rd(m, ins.ops[2]), BITS);
      m.writeReg(ins.ops[0].name, m.mrd(addr, 1));
    },

    // control flow
    b: function (m, ins) { branch(m, ins.ops[0]); },
    bl: function (m, ins) { m.writeReg('lr', BigInt(m.nextAddr())); branch(m, ins.ops[0]); },
    blr: function (m) { m.branchToAddr(m.getReg('lr')); }
  };

  // conditional branches beq/bne/blt/bgt/ble/bge (optional leading cr0,)
  ['eq', 'ne', 'lt', 'gt', 'le', 'ge'].forEach(function (cc) {
    OPS['b' + cc] = function (m, ins) {
      var o = dropCr(ins.ops);
      if (cond(m, cc)) branch(m, o[o.length - 1]);
    };
  });

  function arith3(fn) {
    return function (m, ins) {
      var a = rd(m, ins.ops[1]), b = rd(m, ins.ops[2]);
      var v = uval(fn(a, b), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (ins._rec) core.flags.ppcRecord(m, v, BITS);
    };
  }
  function logImm(fn, alwaysRec) {
    return function (m, ins) {
      var a = rd(m, ins.ops[1]);
      var v = uval(fn(a, uval(ins.ops[2].v, BITS)), BITS);
      m.writeReg(ins.ops[0].name, v);
      if (alwaysRec || ins._rec) core.flags.ppcRecord(m, v, BITS);
    };
  }
  function branch(m, op) {
    if (op.t === 'l') m.branchToLabel(op.name);
    else m.branchToAddr(rd(m, op));
  }

  function exec(m, ins) {
    var mnem = ins.mnem, rec = false;
    // record form: trailing '.' (e.g. add., subf.). andi/ori/xori spelled with '.'
    if (mnem.length > 1 && mnem[mnem.length - 1] === '.') {
      var base = mnem.slice(0, -1);
      if (OPS[base]) { mnem = base; rec = true; }
    }
    var fn = OPS[mnem];
    if (!fn) throw new core.VMError('unsupported instruction "' + ins.mnem + '"');
    ins._rec = rec;
    fn(m, ins);
  }

  var MNEMS = Object.keys(OPS).concat(['add.', 'subf.', 'and.', 'or.', 'xor.',
    'nand.', 'nor.', 'mullw.', 'divw.', 'neg.', 'slw.', 'srw.', 'sraw.',
    'andi.', 'slwi.', 'srwi.', 'srawi.']);

  ASM.arch = ASM.arch || {};
  ASM.arch.ppc = {
    id: 'ppc', name: 'PowerPC (32-bit)', bits: 32, endian: 'big',
    registers: CANON.slice(),
    gpr: CANON.slice(0, 32),
    flagsShown: ['LT', 'GT', 'EQ', 'SO'],
    comment: ['#'],
    cc: {
      argRegs: ['r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10'],
      retReg: 'r3', spReg: 'r1', wordBytes: 4,
      returnVia: 'lr', lrReg: 'lr', stackAlign: 16
    },
    initRegs: initRegs, readReg: readReg, writeReg: writeReg, parse: parse, exec: exec,
    syntax: { registers: CANON.concat(['sp']), mnemonics: MNEMS }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
