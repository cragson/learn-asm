/*
 * learn-asm — x86 (32-bit, Intel syntax) JS backend.
 * Mirrors the x86-64 reference module but constrained to the 32-bit set.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core;
  var uval = core.uval, sval = core.sval, mask = core.mask;

  // ---- register model -----------------------------------------------
  var CANON = ['eax', 'ebx', 'ecx', 'edx', 'esi', 'edi', 'ebp', 'esp'];

  // alias -> {canon, width(bits)}; 16/8-bit writes preserve the upper bits.
  var ALIAS = {};
  (function build() {
    var lo = { eax: 'a', ebx: 'b', ecx: 'c', edx: 'd' };
    Object.keys(lo).forEach(function (c) {
      ALIAS[lo[c] + 'x'] = { canon: c, width: 16 };
      ALIAS[lo[c] + 'l'] = { canon: c, width: 8 };
    });
    var si = { esi: 'si', edi: 'di', ebp: 'bp', esp: 'sp' };
    Object.keys(si).forEach(function (c) {
      ALIAS[si[c]] = { canon: c, width: 16 };
    });
  })();

  var REGSET = {};
  CANON.forEach(function (r) { REGSET[r] = 32; });
  Object.keys(ALIAS).forEach(function (a) { REGSET[a] = ALIAS[a].width; });

  function isReg(t) { return Object.prototype.hasOwnProperty.call(REGSET, (t || '').toLowerCase()); }
  function regBytes(name) { return (REGSET[name.toLowerCase()] || 32) / 8; }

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

  function parseMem(inner, size) {
    var base = null, index = null, scale = 1n, disp = 0n;
    var terms = inner.replace(/\s+/g, '').match(/[+\-]?[^+\-]+/g) || [];
    terms.forEach(function (t) {
      var sign = 1n;
      if (t[0] === '+') t = t.slice(1); else if (t[0] === '-') { sign = -1n; t = t.slice(1); }
      if (t.indexOf('*') >= 0) {
        var parts = t.split('*');
        if (isReg(parts[0])) { index = parts[0].toLowerCase(); scale = BigInt(parts[1]); }
        else { index = parts[1].toLowerCase(); scale = BigInt(parts[0]); }
      } else if (isReg(t)) {
        if (!base) base = t.toLowerCase(); else { index = t.toLowerCase(); scale = 1n; }
      } else {
        disp += sign * parseImm(t);
      }
    });
    return { t: 'm', base: base, index: index, scale: scale, disp: disp, size: size };
  }

  var SIZEKW = { byte: 1, word: 2, dword: 4, qword: 8 };
  function parseOperand(text) {
    var t = text.trim(), size;
    var sz = t.match(/^(byte|word|dword|qword)\s+(ptr\s+)?/i);
    if (sz) { size = SIZEKW[sz[1].toLowerCase()]; t = t.slice(sz[0].length).trim(); }
    if (t[0] === '[') return parseMem(t.slice(1, t.lastIndexOf(']')), size);
    if (isReg(t)) return { t: 'r', name: t.toLowerCase() };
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
      if (!inStr && (c === ';' || c === '#')) break;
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

  // ---- register read/write (sub-register aware) ---------------------
  function readReg(m, name) {
    name = name.toLowerCase();
    if (REGSET[name] === 32 && !ALIAS[name]) return uval(m.rawGet(name), 32);
    var a = ALIAS[name];
    if (!a) return uval(m.rawGet(name), 32);
    return uval(m.rawGet(a.canon), a.width);
  }
  function writeReg(m, name, val) {
    name = name.toLowerCase();
    if (!ALIAS[name]) { m.rawSet(name, uval(val, 32)); return; }
    var a = ALIAS[name], old = m.rawGet(a.canon);
    var w = a.width, keep = old & ~mask(w);
    m.rawSet(a.canon, keep | uval(val, w));
  }

  function initRegs(m) { CANON.forEach(function (r) { m.regs.set(r, 0n); }); }

  // ---- condition codes ----------------------------------------------
  function cond(m, cc) {
    var f = m.f;
    switch (cc) {
      case 'e': case 'z': return f.ZF === 1;
      case 'ne': case 'nz': return f.ZF === 0;
      case 's': return f.SF === 1;
      case 'ns': return f.SF === 0;
      case 'g': case 'nle': return f.ZF === 0 && f.SF === f.OF;
      case 'ge': case 'nl': return f.SF === f.OF;
      case 'l': case 'nge': return f.SF !== f.OF;
      case 'le': case 'ng': return f.ZF === 1 || f.SF !== f.OF;
      case 'a': case 'nbe': return f.CF === 0 && f.ZF === 0;
      case 'ae': case 'nb': case 'nc': return f.CF === 0;
      case 'b': case 'c': case 'nae': return f.CF === 1;
      case 'be': case 'na': return f.CF === 1 || f.ZF === 1;
      case 'o': return f.OF === 1;
      case 'no': return f.OF === 0;
      case 'p': case 'pe': return f.PF === 1;
      case 'np': case 'po': return f.PF === 0;
      default: return null;
    }
  }

  // ---- execution helpers --------------------------------------------
  function opBytes(ins) {
    for (var i = 0; i < ins.ops.length; i++) if (ins.ops[i].t === 'r') return regBytes(ins.ops[i].name);
    for (var j = 0; j < ins.ops.length; j++) if (ins.ops[j].t === 'm' && ins.ops[j].size) return ins.ops[j].size;
    return 4;
  }

  var OPS = {
    nop: function () {},
    hlt: function (m) { m.halted = true; },
    mov: function (m, ins) { var b = opBytes(ins); m.writeOp(ins.ops[0], b, m.readOp(ins.ops[1], b)); },
    lea: function (m, ins) { m.writeOp(ins.ops[0], regBytes(ins.ops[0].name), m.ea(ins.ops[1])); },
    movzx: function (m, ins) {
      var dw = regBytes(ins.ops[0].name);
      var sw = ins.ops[1].t === 'r' ? regBytes(ins.ops[1].name) : (ins.ops[1].size || 1);
      m.writeOp(ins.ops[0], dw, uval(m.readOp(ins.ops[1], sw), sw * 8));
    },
    movsx: function (m, ins) {
      var dw = regBytes(ins.ops[0].name);
      var sw = ins.ops[1].t === 'r' ? regBytes(ins.ops[1].name) : (ins.ops[1].size || 1);
      m.writeOp(ins.ops[0], dw, uval(sval(m.readOp(ins.ops[1], sw), sw * 8), dw * 8));
    },
    add: alu(function (m, a, b, bits) { return core.flags.x86Add(m, a, b, bits); }),
    sub: alu(function (m, a, b, bits) { return core.flags.x86Sub(m, a, b, bits); }),
    and: alu(function (m, a, b, bits) { return core.flags.x86Logic(m, a & b, bits); }),
    or: alu(function (m, a, b, bits) { return core.flags.x86Logic(m, a | b, bits); }),
    xor: alu(function (m, a, b, bits) { return core.flags.x86Logic(m, a ^ b, bits); }),
    cmp: function (m, ins) { var b = opBytes(ins) * 8; core.flags.x86Sub(m, m.readOp(ins.ops[0], b / 8), m.readOp(ins.ops[1], b / 8), b); },
    test: function (m, ins) { var b = opBytes(ins) * 8; core.flags.x86Logic(m, m.readOp(ins.ops[0], b / 8) & m.readOp(ins.ops[1], b / 8), b); },
    inc: function (m, ins) { var b = opBytes(ins), bits = b * 8, cf = m.f.CF; var r = core.flags.x86Add(m, m.readOp(ins.ops[0], b), 1n, bits); m.f.CF = cf; m.writeOp(ins.ops[0], b, r); },
    dec: function (m, ins) { var b = opBytes(ins), bits = b * 8, cf = m.f.CF; var r = core.flags.x86Sub(m, m.readOp(ins.ops[0], b), 1n, bits); m.f.CF = cf; m.writeOp(ins.ops[0], b, r); },
    neg: function (m, ins) { var b = opBytes(ins), bits = b * 8; var r = core.flags.x86Sub(m, 0n, m.readOp(ins.ops[0], b), bits); m.writeOp(ins.ops[0], b, r); },
    not: function (m, ins) { var b = opBytes(ins), bits = b * 8; m.writeOp(ins.ops[0], b, uval(~m.readOp(ins.ops[0], b), bits)); },
    shl: shift('l', false), sal: shift('l', false),
    shr: shift('r', false), sar: shift('r', true),
    push: function (m, ins) { m.push(uval(m.readOp(ins.ops[0], 4), 32), 4); },
    pop: function (m, ins) { m.writeOp(ins.ops[0], 4, m.pop(4)); },
    call: function (m, ins) { m.push(BigInt(m.nextAddr()), 4); branch(m, ins.ops[0]); },
    ret: function (m, ins) {
      var addr = m.pop(4);
      if (ins.ops && ins.ops.length) m.setReg('esp', m.getReg('esp') + m.readOp(ins.ops[0], 4)); // ret N: callee pops N argument bytes
      m.branchToAddr(addr);
    },
    jmp: function (m, ins) { branch(m, ins.ops[0]); },
    imul: function (m, ins) {
      var b = opBytes(ins), bits = b * 8;
      if (ins.ops.length === 1) {                          // edx:eax = eax * src
        var p = sval(readAcc(m, b), bits) * sval(m.readOp(ins.ops[0], b), bits);
        writeAccPair(m, b, uval(p, bits * 2));
      } else {
        var src = ins.ops.length === 3 ? m.readOp(ins.ops[2], b) : m.readOp(ins.ops[1], b);
        var dst = ins.ops.length === 3 ? m.readOp(ins.ops[1], b) : m.readOp(ins.ops[0], b);
        var full = sval(dst, bits) * sval(src, bits);
        var res = uval(full, bits);
        m.f.OF = m.f.CF = (sval(res, bits) === full ? 0 : 1);
        m.writeOp(ins.ops[0], b, res);
      }
    },
    mul: function (m, ins) {
      var b = opBytes(ins), bits = b * 8;
      var p = uval(readAcc(m, b), bits) * uval(m.readOp(ins.ops[0], b), bits);
      writeAccPair(m, b, uval(p, bits * 2));
    },
    idiv: function (m, ins) { divide(m, ins, true); },
    div: function (m, ins) { divide(m, ins, false); },
    cdq: function (m) { m.writeReg('edx', sval(m.readReg('eax'), 32) < 0n ? 0xffffffffn : 0n); }
  };

  // build conditional jmp/cmov/set families
  ['e', 'z', 'ne', 'nz', 's', 'ns', 'g', 'nle', 'ge', 'nl', 'l', 'nge', 'le', 'ng',
    'a', 'nbe', 'ae', 'nb', 'nc', 'b', 'c', 'nae', 'be', 'na', 'o', 'no', 'p', 'pe', 'np', 'po']
    .forEach(function (cc) {
      OPS['j' + cc] = function (m, ins) { if (cond(m, cc)) branch(m, ins.ops[0]); };
      OPS['cmov' + cc] = function (m, ins) { var b = opBytes(ins); if (cond(m, cc)) m.writeOp(ins.ops[0], b, m.readOp(ins.ops[1], b)); };
      OPS['set' + cc] = function (m, ins) { m.writeOp(ins.ops[0], 1, cond(m, cc) ? 1n : 0n); };
    });

  function alu(fn) {
    return function (m, ins) {
      var b = opBytes(ins), bits = b * 8;
      var a = uval(m.readOp(ins.ops[0], b), bits), s = uval(m.readOp(ins.ops[1], b), bits);
      m.writeOp(ins.ops[0], b, fn(m, a, s, bits));
    };
  }
  function shift(dir, arith) {
    return function (m, ins) {
      var b = opBytes(ins), bits = b * 8;
      var cnt = Number(uval(m.readOp(ins.ops[1], 1), 8)) & 31;
      var v = uval(m.readOp(ins.ops[0], b), bits), res, cf = m.f.CF;
      if (cnt === 0) { return; }
      if (dir === 'l') { cf = Number((v >> BigInt(bits - cnt)) & 1n); res = uval(v << BigInt(cnt), bits); }
      else if (arith) { cf = Number((v >> BigInt(cnt - 1)) & 1n); res = uval(sval(v, bits) >> BigInt(cnt), bits); }
      else { cf = Number((v >> BigInt(cnt - 1)) & 1n); res = v >> BigInt(cnt); }
      m.f.CF = cf;
      m.f.ZF = res === 0n ? 1 : 0; m.f.SF = Number(core.signBit(res, bits)); m.f.PF = core.parity8(res);
      m.writeOp(ins.ops[0], b, res);
    };
  }
  function branch(m, op) {
    if (op.t === 'l') m.branchToLabel(op.name);
    else m.branchToAddr(m.readOp(op, 4));
  }
  function readAcc(m, b) { return m.readReg(b === 4 ? 'eax' : b === 2 ? 'ax' : 'al'); }
  function writeAccPair(m, b, prod) {
    var bits = b * 8;
    var lo = uval(prod, bits), hi = uval(prod >> BigInt(bits), bits);
    m.writeReg(b === 4 ? 'eax' : 'ax', lo); m.writeReg(b === 4 ? 'edx' : 'dx', hi);
  }
  function divide(m, ins, signed) {
    var b = opBytes(ins), bits = b * 8;
    var hiName = b === 4 ? 'edx' : 'dx';
    var loName = b === 4 ? 'eax' : 'ax';
    var hi = m.readReg(hiName), lo = m.readReg(loName);
    var num = (uval(hi, bits) << BigInt(bits)) | uval(lo, bits);
    if (signed) num = (sval(hi, bits) << BigInt(bits)) | uval(lo, bits);
    var d = signed ? sval(m.readOp(ins.ops[0], b), bits) : uval(m.readOp(ins.ops[0], b), bits);
    if (d === 0n) throw new core.VMError('division by zero');
    var nd = signed ? num : uval(num, bits * 2);
    var q = nd / d, r = nd % d;
    m.writeReg(loName, uval(q, bits)); m.writeReg(hiName, uval(r, bits));
  }

  function exec(m, ins) {
    var fn = OPS[ins.mnem];
    if (!fn) throw new core.VMError('unsupported instruction "' + ins.mnem + '"');
    fn(m, ins);
  }

  ASM.arch = ASM.arch || {};
  ASM.arch.x86 = {
    id: 'x86', name: 'x86 (32-bit, Intel)', bits: 32, endian: 'little',
    registers: CANON.slice(),
    gpr: ['eax', 'ebx', 'ecx', 'edx', 'esi', 'edi'],
    flagsShown: ['CF', 'ZF', 'SF', 'OF', 'PF'],
    comment: [';', '#'],
    cc: { argRegs: [], retReg: 'eax', spReg: 'esp', wordBytes: 4, returnVia: 'stack', stackAlign: 16 },
    aliasMap: ALIAS, regWidths: REGSET,
    initRegs: initRegs, readReg: readReg, writeReg: writeReg, parse: parse, exec: exec,
    syntax: { registers: Object.keys(REGSET), mnemonics: Object.keys(OPS), sizeKw: Object.keys(SIZEKW) }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
