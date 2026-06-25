/*
 * learn-asm — ARM (AArch32 / ARM32) JS backend.
 * Mirrors the x86-64 reference module. 32-bit, little-endian.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core;
  var uval = core.uval, sval = core.sval, mask = core.mask;

  // ---- register model -----------------------------------------------
  var CANON = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7',
    'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];

  var ALIAS = { sp: 'r13', lr: 'r14', pc: 'r15' };

  var REGSET = {};
  CANON.forEach(function (r) { REGSET[r] = 32; });
  Object.keys(ALIAS).forEach(function (a) { REGSET[a] = 32; });

  function canonOf(name) {
    name = (name || '').toLowerCase();
    if (ALIAS[name]) return ALIAS[name];
    return name;
  }
  function isReg(t) { return Object.prototype.hasOwnProperty.call(REGSET, (t || '').toLowerCase()); }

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

  // ARM memory operands: [rN] / [rN, #imm] / [rN, rM] / [rN, rM, lsl #k]
  function parseMem(inner, size) {
    var base = null, index = null, scale = 1n, disp = 0n;
    var parts = inner.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length) {
      if (!isReg(parts[0])) throw new core.VMError('bad memory base "' + parts[0] + '"');
      base = canonOf(parts[0]);
      for (var i = 1; i < parts.length; i++) {
        var p = parts[i];
        if (p[0] === '#') {
          disp += parseImm(p.slice(1));
        } else if (isReg(p)) {
          index = canonOf(p);
        } else {
          // shift on index, e.g. "lsl #k"
          var sh = p.match(/^(lsl|lsr|asr)\s*#?(.+)$/i);
          if (sh) { scale = 1n << parseImm(sh[2]); }
          else throw new core.VMError('bad memory term "' + p + '"');
        }
      }
    }
    return { t: 'm', base: base, index: index, scale: scale, disp: disp, size: size };
  }

  function parseOperand(text) {
    var t = text.trim();
    if (t[0] === '[') return parseMem(t.slice(1, t.lastIndexOf(']')), null);
    if (t[0] === '#') return { t: 'i', v: parseImm(t.slice(1)) };
    if (isReg(t)) return { t: 'r', name: canonOf(t) };
    if (/^[+\-]?(0x[0-9a-f]+|0b[01]+|[0-9]+|'.')/i.test(t)) return { t: 'i', v: parseImm(t) };
    return { t: 'l', name: t };
  }

  function splitOperands(s) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === '[') depth++; else if (c === ']') depth--;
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
      if (!inStr && (c === '@' || c === ';')) break;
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
      if (line[0] === '.') return; // ignore directives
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
  function readReg(m, name) { return uval(m.rawGet(canonOf(name)), 32); }
  function writeReg(m, name, val) { m.rawSet(canonOf(name), uval(val, 32)); }
  function initRegs(m) { CANON.forEach(function (r) { m.regs.set(r, 0n); }); }

  // ---- condition codes (NZCV) ---------------------------------------
  function cond(m, cc) {
    var f = m.f;
    var N = f.N | 0, Z = f.Z | 0, C = f.C | 0, V = f.V | 0;
    switch (cc) {
      case 'eq': return Z === 1;
      case 'ne': return Z === 0;
      case 'cs': case 'hs': return C === 1;
      case 'cc': case 'lo': return C === 0;
      case 'mi': return N === 1;
      case 'pl': return N === 0;
      case 'vs': return V === 1;
      case 'vc': return V === 0;
      case 'hi': return C === 1 && Z === 0;
      case 'ls': return C === 0 || Z === 1;
      case 'ge': return N === V;
      case 'lt': return N !== V;
      case 'gt': return Z === 0 && N === V;
      case 'le': return Z === 1 || N !== V;
      case 'al': return true;
      default: return null;
    }
  }

  var BITS = 32;

  // op2 value: register or immediate (second/third source operand)
  function val(m, op) { return uval(m.readOp(op, 4), BITS); }

  var OPS = {
    nop: function () {},

    mov: function (m, ins) { m.writeReg(ins.ops[0].name, val(m, ins.ops[1])); },
    mvn: function (m, ins) { m.writeReg(ins.ops[0].name, uval(~val(m, ins.ops[1]), BITS)); },
    // 16-bit immediate halves — the portable way to build a full 32-bit constant
    movw: function (m, ins) { m.writeReg(ins.ops[0].name, val(m, ins.ops[1]) & 0xffffn); },
    movt: function (m, ins) { var old = m.readReg(ins.ops[0].name); m.writeReg(ins.ops[0].name, (old & 0xffffn) | ((val(m, ins.ops[1]) & 0xffffn) << 16n)); },

    // data-processing (no flags)
    add: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) + val(m, ins.ops[2]), BITS)); },
    sub: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) - val(m, ins.ops[2]), BITS)); },
    rsb: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[2]) - val(m, ins.ops[1]), BITS)); },
    mul: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) * val(m, ins.ops[2]), BITS)); },
    and: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) & val(m, ins.ops[2]), BITS)); },
    orr: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) | val(m, ins.ops[2]), BITS)); },
    eor: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) ^ val(m, ins.ops[2]), BITS)); },
    bic: function (m, ins) { m.writeReg(ins.ops[0].name, uval(val(m, ins.ops[1]) & uval(~val(m, ins.ops[2]), BITS), BITS)); },

    // flag-setting forms
    adds: function (m, ins) { m.writeReg(ins.ops[0].name, core.flags.armAdd(m, val(m, ins.ops[1]), val(m, ins.ops[2]), BITS)); },
    subs: function (m, ins) { m.writeReg(ins.ops[0].name, core.flags.armSub(m, val(m, ins.ops[1]), val(m, ins.ops[2]), BITS)); },

    cmp: function (m, ins) { core.flags.armSub(m, val(m, ins.ops[0]), val(m, ins.ops[1]), BITS); },
    cmn: function (m, ins) { core.flags.armAdd(m, val(m, ins.ops[0]), val(m, ins.ops[1]), BITS); },
    tst: function (m, ins) {
      var r = uval(val(m, ins.ops[0]) & val(m, ins.ops[1]), BITS);
      m.f.Z = r === 0n ? 1 : 0; m.f.N = Number(core.signBit(r, BITS));
    },

    // shifts (rd, rn, #k  or  rd, rn, rm)
    lsl: shiftOp('l', false),
    lsr: shiftOp('r', false),
    asr: shiftOp('r', true),

    // branches
    b: function (m, ins) { branch(m, ins.ops[0]); },
    bl: function (m, ins) { m.setReg('lr', BigInt(m.nextAddr())); branch(m, ins.ops[0]); },
    bx: function (m, ins) { m.branchToAddr(val(m, ins.ops[0])); }
  };

  // conditional branches b<cond>
  ['eq', 'ne', 'cs', 'hs', 'cc', 'lo', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le', 'al']
    .forEach(function (cc) {
      OPS['b' + cc] = function (m, ins) { if (cond(m, cc)) branch(m, ins.ops[0]); };
      // conditional moves: movgt, movlt, etc.
      OPS['mov' + cc] = function (m, ins) { if (cond(m, cc)) m.writeReg(ins.ops[0].name, val(m, ins.ops[1])); };
    });

  function shiftOp(dir, arith) {
    return function (m, ins) {
      var v = uval(m.readReg(ins.ops[1].name), BITS);
      var cnt = Number(val(m, ins.ops[2])) & 0xff;
      var res;
      if (cnt === 0) res = v;
      else if (cnt >= 32) {
        if (dir === 'l') res = 0n;
        else if (arith) res = sval(v, BITS) < 0n ? mask(BITS) : 0n;
        else res = 0n;
      } else if (dir === 'l') res = uval(v << BigInt(cnt), BITS);
      else if (arith) res = uval(sval(v, BITS) >> BigInt(cnt), BITS);
      else res = v >> BigInt(cnt);
      m.writeReg(ins.ops[0].name, res);
    };
  }

  function branch(m, op) {
    if (op.t === 'l') m.branchToLabel(op.name);
    else m.branchToAddr(val(m, op));
  }

  // loads/stores
  OPS.ldr = function (m, ins) { m.writeReg(ins.ops[0].name, m.mrd(m.ea(ins.ops[1]), 4)); };
  OPS.str = function (m, ins) { m.mwr(m.ea(ins.ops[1]), 4, m.readReg(ins.ops[0].name)); };
  OPS.ldrb = function (m, ins) { m.writeReg(ins.ops[0].name, uval(m.mrd(m.ea(ins.ops[1]), 1), BITS)); };
  OPS.strb = function (m, ins) { m.mwr(m.ea(ins.ops[1]), 1, m.readReg(ins.ops[0].name) & 0xffn); };

  function exec(m, ins) {
    if (ins.mnem === 'mov' && ins.ops[0] && ins.ops[0].name === 'pc' &&
        ins.ops[1] && ins.ops[1].t === 'r' && ins.ops[1].name === 'lr') {
      m.branchToAddr(m.readReg('lr')); return;
    }
    var fn = OPS[ins.mnem];
    if (!fn) throw new core.VMError('unsupported instruction "' + ins.mnem + '"');
    fn(m, ins);
  }

  ASM.arch = ASM.arch || {};
  ASM.arch.arm = {
    id: 'arm', name: 'ARM (AArch32)', bits: 32, endian: 'little',
    registers: CANON.slice(),
    gpr: ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r11', 'r12'],
    flagsShown: ['N', 'Z', 'C', 'V'],
    comment: ['@', ';'],
    cc: { argRegs: ['r0', 'r1', 'r2', 'r3'], retReg: 'r0', spReg: 'sp', wordBytes: 4, returnVia: 'lr', lrReg: 'lr', stackAlign: 8 },
    aliasMap: ALIAS, regWidths: REGSET,
    initRegs: initRegs, readReg: readReg, writeReg: writeReg, parse: parse, exec: exec,
    syntax: { registers: Object.keys(REGSET), mnemonics: Object.keys(OPS) }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
