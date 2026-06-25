/*
 * learn-asm — assembler/disassembler Web Worker.
 * Runs Keystone (assemble) + Capstone (disassemble) entirely OFF the main
 * thread, so parsing the engine glue and — crucially — COMPILING the
 * WebAssembly never freezes the UI. The main thread talks to this worker via
 * postMessage and updates the "Machine code" panel asynchronously.
 *
 * Protocol (main -> worker):
 *   { type:'init', base }                 -> { type:'ready', ks, cs }
 *   { type:'assemble', id, arch, source, addr } -> { type:'result', id, result:{ok,bytes,error} }
 *   { type:'disasm',   id, arch, bytes, base }  -> { type:'result', id, result:[rows]|null }
 */
'use strict';
var KS = null, CS = null, BASE = '';

// Our solutions are written in NASM dialect (';' comments, "byte [mem]" without
// "ptr"). Keystone's OPT_SYNTAX_INTEL is the LLVM Intel parser, which treats ';'
// as a STATEMENT SEPARATOR and requires "byte ptr [mem]". Rewrite the source to
// that dialect (x86/x64 only) — verified against clang's LLVM Intel assembler.
// The transform only removes comments and adds "ptr", so the encoded bytes are
// identical. (ARM/MIPS/PPC use GAS syntax natively — do NOT touch them: '#' is an
// ARM immediate prefix, not a comment.)
function toLLVMIntel(src) {
  return src.split('\n').map(function (line) {
    var ci = -1, inq = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === "'") inq = !inq;
      else if (!inq && (ch === ';' || ch === '#')) { ci = i; break; }
    }
    if (ci >= 0) line = line.slice(0, ci);
    return line.replace(/\b(byte|word|dword|qword)\s+(?!ptr\b)\[/gi, '$1 ptr [');
  }).join('\n');
}

function modeFor(mod, archId) {
  if (!mod) return null;
  function v(n) { return mod[n]; }
  var be = v('MODE_BIG_ENDIAN') || 0;
  switch (archId) {
    case 'x86': return { arch: v('ARCH_X86'), mode: v('MODE_32') };
    case 'x64': return { arch: v('ARCH_X86'), mode: v('MODE_64') };
    case 'arm': return { arch: v('ARCH_ARM'), mode: (v('MODE_ARM') || 0) };
    case 'mips': return { arch: v('ARCH_MIPS'), mode: (v('MODE_MIPS32') != null ? v('MODE_MIPS32') : v('MODE_32')) | be };
    case 'ppc': return { arch: v('ARCH_PPC'), mode: (v('MODE_PPC32') != null ? v('MODE_PPC32') : v('MODE_32')) | be };
    default: return null;
  }
}

function assemble(archId, source, addr) {
  if (!KS) return { ok: false, error: 'Keystone not loaded' };
  var c = modeFor(KS, archId);
  if (!c || c.arch == null) return { ok: false, error: 'Keystone: unsupported arch ' + archId };
  var inst;
  try { inst = new KS.Keystone(c.arch, c.mode); } catch (e) { return { ok: false, error: 'Keystone init: ' + e }; }
  try {
    var text = source;
    if (archId === 'x86' || archId === 'x64') { inst.option(KS.OPT_SYNTAX, KS.OPT_SYNTAX_INTEL); text = toLLVMIntel(source); }
    var r = inst.asm(text, addr || 0);
    if (!r || r.failed) {
      var code = 0; try { code = inst.errno(); } catch (e2) {}
      return { ok: false, error: 'assembly failed' + (code ? (': ' + (KS.strerror ? KS.strerror(code) : code)) : '') };
    }
    return { ok: true, bytes: Array.prototype.slice.call(r.mc) };
  } catch (e) {
    return { ok: false, error: 'assemble error: ' + (e && e.message ? e.message : e) };
  } finally { try { inst.close(); } catch (e3) {} }
}

function disasm(archId, bytes, base) {
  if (!CS) return null;
  var c = modeFor(CS, archId);
  if (!c || c.arch == null) return null;
  var inst;
  try { inst = new CS.Capstone(c.arch, c.mode); } catch (e) { return null; }
  try {
    var out = inst.disasm(new Uint8Array(bytes), base || 0);
    return (out || []).map(function (i) {
      return { addr: Number(i.address), mnemonic: i.mnemonic, opStr: i.op_str, bytes: i.bytes ? Array.prototype.slice.call(i.bytes) : [] };
    });
  } catch (e) { return null; } finally { try { inst.close(); } catch (e4) {} }
}

self.onmessage = function (e) {
  var msg = e.data || {};
  if (msg.type === 'init') {
    BASE = msg.base || '';
    (async function () {
      try { importScripts(BASE + 'keystone.js'); KS = await self.MKeystone({ locateFile: function (p) { return BASE + p; } }); }
      catch (err) { KS = null; }
      try { importScripts(BASE + 'capstone.js'); CS = await self.MCapstone({ locateFile: function (p) { return BASE + p; } }); }
      catch (err) { CS = null; }
      try { console.log('[asm-worker] ready: keystone=' + !!KS + ' capstone=' + !!CS); } catch (e) {}
      self.postMessage({ type: 'ready', ks: !!KS, cs: !!CS });
    })();
    return;
  }
  // assemble + disassemble in a single round-trip (avoids two-hop staleness)
  if (msg.type === 'asmdis') {
    var asm = assemble(msg.arch, msg.source, msg.addr);
    var rows = (asm && asm.ok) ? disasm(msg.arch, asm.bytes, msg.base) : null;
    self.postMessage({ type: 'result', id: msg.id, result: { asm: asm, rows: rows } });
    return;
  }
  if (msg.type === 'assemble') { self.postMessage({ type: 'result', id: msg.id, result: assemble(msg.arch, msg.source, msg.addr) }); return; }
  if (msg.type === 'disasm') { self.postMessage({ type: 'result', id: msg.id, result: disasm(msg.arch, msg.bytes, msg.base) }); return; }
};
