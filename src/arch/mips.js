/*
 * learn-asm — MIPS32 (big-endian) JS backend.
 * Mirrors the x86-64 reference module for the learn-asm teaching engine.
 *
 * TEACHING SIMPLIFICATION: branch delay slots are NOT modeled. Every
 * branch/jump takes effect immediately (the instruction after a taken
 * branch is NOT executed first). This matches MARS with "delayed
 * branching" turned off, which is the default mental model for learners.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var core = ASM.core;
  var uval = core.uval, sval = core.sval;

  var BITS = 32;

  // ---- register model -----------------------------------------------
  // canonical store keys are numeric: '$0'..'$31'. Display order matches.
  var CANON = [];
  for (var i = 0; i < 32; i++) CANON.push('$' + i);

  // alias name -> numeric canonical name
  var ALIAS = {
    '$zero': '$0',
    '$at': '$1',
    '$v0': '$2', '$v1': '$3',
    '$a0': '$4', '$a1': '$5', '$a2': '$6', '$a3': '$7',
    '$t0': '$8', '$t1': '$9', '$t2': '$10', '$t3': '$11',
    '$t4': '$12', '$t5': '$13', '$t6': '$14', '$t7': '$15',
    '$s0': '$16', '$s1': '$17', '$s2': '$18', '$s3': '$19',
    '$s4': '$20', '$s5': '$21', '$s6': '$22', '$s7': '$23',
    '$t8': '$24', '$t9': '$25',
    '$k0': '$26', '$k1': '$27',
    '$gp': '$28', '$sp': '$29', '$fp': '$30', '$ra': '$31'
  };

  function canon(name) {
    name = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(ALIAS, name)) return ALIAS[name];
    if (/^\$\d+$/.test(name)) return name;
    return null;
  }
  function isReg(t) { return canon(t) != null; }

  var ALL_REG_NAMES = CANON.slice().concat(Object.keys(ALIAS));

  // ---- immediate parsing --------------------------------------------
  function parseImm(t) {
    t = t.trim(); var neg = false;
    if (t[0] === '+') t = t.slice(1); else if (t[0] === '-') { neg = true; t = t.slice(1); }
    var v;
    if (/^0x[0-9a-f]+$/i.test(t)) v = BigInt(t);
    else if (/^0b[01]+$/i.test(t)) v = BigInt(t);
    else if (/^[0-9]+$/.test(t)) v = BigInt(t);
    else throw new core.VMError('bad immediate "' + t + '"');
    return neg ? -v : v;
  }

  // ---- operand parsing ----------------------------------------------
  // forms: $reg | imm | offset($reg) | label
  function parseOperand(text) {
    var t = text.trim();
    // memory form: disp($reg)
    var mm = t.match(/^([+\-]?(?:0x[0-9a-f]+|0b[01]+|\d+))?\s*\(\s*(\$[A-Za-z0-9]+)\s*\)$/i);
    if (mm) {
      var disp = mm[1] != null && mm[1] !== '' ? parseImm(mm[1]) : 0n;
      var base = canon(mm[2]);
      if (!base) throw new core.VMError('bad base register "' + mm[2] + '"');
      return { t: 'm', base: base, disp: disp };
    }
    if (isReg(t)) return { t: 'r', name: canon(t) };
    if (/^[+\-]?(0x[0-9a-f]+|0b[01]+|\d+)$/i.test(t)) return { t: 'i', v: parseImm(t) };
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
    var idx = line.indexOf('#');
    return idx >= 0 ? line.slice(0, idx) : line;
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
  function readReg(m, name) {
    var c = canon(name);
    if (!c) throw new core.VMError('unknown register "' + name + '"');
    if (c === '$0') return 0n;
    return uval(m.rawGet(c), BITS);
  }
  function writeReg(m, name, val) {
    var c = canon(name);
    if (!c) throw new core.VMError('unknown register "' + name + '"');
    if (c === '$0') return; // hardwired zero ignores writes
    m.rawSet(c, uval(val, BITS));
  }

  function initRegs(m) { CANON.forEach(function (r) { m.regs.set(r, 0n); }); }

  // ---- exec helpers -------------------------------------------------
  function rd(ins, i) { return ins.ops[i]; }
  function rv(m, op) { return m.readOp(op, 4); }

  // R-type 3-operand: rd, rs, rt
  function r3(fn) {
    return function (m, ins) {
      var a = readReg(m, ins.ops[1].name);
      var b = readReg(m, ins.ops[2].name);
      writeReg(m, ins.ops[0].name, fn(a, b));
    };
  }
  // I-type: rt, rs, imm
  function i3(fn, signedImm) {
    return function (m, ins) {
      var a = readReg(m, ins.ops[1].name);
      var imm = BigInt(ins.ops[2].v);
      imm = signedImm ? sval(imm, 16) : uval(imm, 16);
      writeReg(m, ins.ops[0].name, fn(a, imm));
    };
  }
  // shift by shamt: rd, rt, shamt
  function shiftImm(fn) {
    return function (m, ins) {
      var v = readReg(m, ins.ops[1].name);
      var sh = Number(uval(BigInt(ins.ops[2].v), 32)) & 31;
      writeReg(m, ins.ops[0].name, fn(v, sh));
    };
  }
  // shift by variable: rd, rt, rs
  function shiftVar(fn) {
    return function (m, ins) {
      var v = readReg(m, ins.ops[1].name);
      var sh = Number(readReg(m, ins.ops[2].name) & 31n);
      writeReg(m, ins.ops[0].name, fn(v, sh));
    };
  }

  function branchTarget(m, op) {
    if (op.t === 'l') m.branchToLabel(op.name);
    else m.branchToAddr(m.readOp(op, 4));
  }

  var OPS = {
    nop: function () {},

    // arithmetic
    add: r3(function (a, b) { return uval(a + b, BITS); }),
    addu: r3(function (a, b) { return uval(a + b, BITS); }),
    sub: r3(function (a, b) { return uval(a - b, BITS); }),
    subu: r3(function (a, b) { return uval(a - b, BITS); }),
    addi: i3(function (a, imm) { return uval(a + imm, BITS); }, true),
    addiu: i3(function (a, imm) { return uval(a + imm, BITS); }, true),

    // logical
    and: r3(function (a, b) { return uval(a & b, BITS); }),
    or: r3(function (a, b) { return uval(a | b, BITS); }),
    xor: r3(function (a, b) { return uval(a ^ b, BITS); }),
    nor: r3(function (a, b) { return uval(~(a | b), BITS); }),
    andi: i3(function (a, imm) { return uval(a & imm, BITS); }, false),
    ori: i3(function (a, imm) { return uval(a | imm, BITS); }, false),
    xori: i3(function (a, imm) { return uval(a ^ imm, BITS); }, false),

    // shifts
    sll: shiftImm(function (v, sh) { return uval(v << BigInt(sh), BITS); }),
    srl: shiftImm(function (v, sh) { return uval(v >> BigInt(sh), BITS); }),
    sra: shiftImm(function (v, sh) { return uval(sval(v, BITS) >> BigInt(sh), BITS); }),
    sllv: shiftVar(function (v, sh) { return uval(v << BigInt(sh), BITS); }),
    srlv: shiftVar(function (v, sh) { return uval(v >> BigInt(sh), BITS); }),
    srav: shiftVar(function (v, sh) { return uval(sval(v, BITS) >> BigInt(sh), BITS); }),

    // set-less-than
    slt: r3(function (a, b) { return sval(a, BITS) < sval(b, BITS) ? 1n : 0n; }),
    sltu: r3(function (a, b) { return uval(a, BITS) < uval(b, BITS) ? 1n : 0n; }),
    slti: i3(function (a, imm) { return sval(a, BITS) < sval(imm, BITS) ? 1n : 0n; }, true),
    sltiu: i3(function (a, imm) { return uval(a, BITS) < uval(imm, BITS) ? 1n : 0n; }, true),

    // multiply / divide
    mul: r3(function (a, b) { return uval(sval(a, BITS) * sval(b, BITS), BITS); }),
    mult: function (m, ins) {
      var a = sval(readReg(m, ins.ops[0].name), BITS);
      var b = sval(readReg(m, ins.ops[1].name), BITS);
      var p = a * b;
      m.lo = uval(p, BITS);
      m.hi = uval(p >> 32n, BITS);
    },
    multu: function (m, ins) {
      var a = uval(readReg(m, ins.ops[0].name), BITS);
      var b = uval(readReg(m, ins.ops[1].name), BITS);
      var p = a * b;
      m.lo = uval(p, BITS);
      m.hi = uval(p >> 32n, BITS);
    },
    div: function (m, ins) {
      var a = sval(readReg(m, ins.ops[0].name), BITS);
      var b = sval(readReg(m, ins.ops[1].name), BITS);
      if (b === 0n) throw new core.VMError('division by zero');
      m.lo = uval(a / b, BITS);
      m.hi = uval(a % b, BITS);
    },
    divu: function (m, ins) {
      var a = uval(readReg(m, ins.ops[0].name), BITS);
      var b = uval(readReg(m, ins.ops[1].name), BITS);
      if (b === 0n) throw new core.VMError('division by zero');
      m.lo = uval(a / b, BITS);
      m.hi = uval(a % b, BITS);
    },
    mfhi: function (m, ins) { writeReg(m, ins.ops[0].name, m.hi); },
    mflo: function (m, ins) { writeReg(m, ins.ops[0].name, m.lo); },

    // data movement / pseudo
    move: function (m, ins) { writeReg(m, ins.ops[0].name, readReg(m, ins.ops[1].name)); },
    li: function (m, ins) { writeReg(m, ins.ops[0].name, uval(BigInt(ins.ops[1].v), BITS)); },
    lui: function (m, ins) { writeReg(m, ins.ops[0].name, uval(uval(BigInt(ins.ops[1].v), 16) << 16n, BITS)); },

    // memory
    lw: function (m, ins) { writeReg(m, ins.ops[0].name, m.mrd(m.ea(ins.ops[1]), 4)); },
    sw: function (m, ins) { m.mwr(m.ea(ins.ops[1]), 4, readReg(m, ins.ops[0].name)); },
    lb: function (m, ins) { writeReg(m, ins.ops[0].name, uval(sval(m.mrd(m.ea(ins.ops[1]), 1), 8), BITS)); },
    lbu: function (m, ins) { writeReg(m, ins.ops[0].name, uval(m.mrd(m.ea(ins.ops[1]), 1), BITS)); },
    sb: function (m, ins) { m.mwr(m.ea(ins.ops[1]), 1, readReg(m, ins.ops[0].name) & 0xffn); },

    // branches (compare two regs)
    beq: function (m, ins) {
      if (readReg(m, ins.ops[0].name) === readReg(m, ins.ops[1].name)) branchTarget(m, ins.ops[2]);
    },
    bne: function (m, ins) {
      if (readReg(m, ins.ops[0].name) !== readReg(m, ins.ops[1].name)) branchTarget(m, ins.ops[2]);
    },
    // branches vs zero
    blez: function (m, ins) { if (sval(readReg(m, ins.ops[0].name), BITS) <= 0n) branchTarget(m, ins.ops[1]); },
    bgtz: function (m, ins) { if (sval(readReg(m, ins.ops[0].name), BITS) > 0n) branchTarget(m, ins.ops[1]); },
    bltz: function (m, ins) { if (sval(readReg(m, ins.ops[0].name), BITS) < 0n) branchTarget(m, ins.ops[1]); },
    bgez: function (m, ins) { if (sval(readReg(m, ins.ops[0].name), BITS) >= 0n) branchTarget(m, ins.ops[1]); },
    bgezal: function (m, ins) {
      if (sval(readReg(m, ins.ops[0].name), BITS) >= 0n) {
        writeReg(m, '$ra', BigInt(m.nextAddr()));
        branchTarget(m, ins.ops[1]);
      }
    },
    b: function (m, ins) { branchTarget(m, ins.ops[0]); },

    // jumps
    j: function (m, ins) { branchTarget(m, ins.ops[0]); },
    jal: function (m, ins) { writeReg(m, '$ra', BigInt(m.nextAddr())); branchTarget(m, ins.ops[0]); },
    jr: function (m, ins) { m.branchToAddr(readReg(m, ins.ops[0].name)); },
    jalr: function (m, ins) {
      // jalr rd, rs  OR  jalr rs (rd defaults to $ra)
      if (ins.ops.length === 2) {
        var target = readReg(m, ins.ops[1].name);
        writeReg(m, ins.ops[0].name, BigInt(m.nextAddr()));
        m.branchToAddr(target);
      } else {
        var t = readReg(m, ins.ops[0].name);
        writeReg(m, '$ra', BigInt(m.nextAddr()));
        m.branchToAddr(t);
      }
    }
  };

  function exec(m, ins) {
    var fn = OPS[ins.mnem];
    if (!fn) throw new core.VMError('unsupported instruction "' + ins.mnem + '"');
    fn(m, ins);
  }

  ASM.arch = ASM.arch || {};
  ASM.arch.mips = {
    id: 'mips', name: 'MIPS32', bits: BITS, endian: 'big',
    registers: CANON.slice(),
    gpr: ['$8', '$9', '$10', '$11', '$12', '$13', '$14', '$15', '$2', '$3'],
    flagsShown: [],
    comment: ['#'],
    cc: {
      argRegs: ['$a0', '$a1', '$a2', '$a3'], retReg: '$v0', spReg: '$sp',
      wordBytes: 4, returnVia: 'lr', lrReg: '$ra', stackAlign: 8
    },
    aliasMap: ALIAS,
    initRegs: initRegs, readReg: readReg, writeReg: writeReg, parse: parse, exec: exec,
    syntax: { registers: ALL_REG_NAMES, mnemonics: Object.keys(OPS) }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
