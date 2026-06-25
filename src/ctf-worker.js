/*
 * ctf-worker.js — Tier-2 CTF runtime (P1): runs REAL compiled x86-64 challenge
 * binaries on the Unicorn CPU emulator, off the main thread.
 *
 * Memory model (W^X, like a real process):
 *   - the challenge image  -> READ|EXEC   (code; not writable)
 *   - stack & input buffer -> READ|WRITE  (data; NOT executable  => real NX)
 * So injected "shellcode" on the stack/input faults on fetch — you must ROP.
 *
 * Win detection without hooks: emu_start(entry, until=win). An exploited return
 * lands on win and stops there (RIP==win); an unexploited/short return goes to an
 * unmapped sentinel and faults. Everything stays inside Unicorn's sandbox.
 */
'use strict';
var M = null, BASE = '';

function b64ToBytes(b64) {
  var s = atob(b64), a = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
function u64le(v) {                       // BigInt/number -> 8 little-endian bytes
  v = BigInt(v); var a = new Array(8);
  for (var i = 0; i < 8; i++) { a[i] = Number(v & 0xffn); v >>= 8n; }
  return a;
}
function bytesToU64(arr) {                // 8 little-endian bytes -> BigInt
  var v = 0n;
  for (var i = 7; i >= 0; i--) v = (v << 8n) | BigInt(arr[i] & 0xff);
  return v;
}
var PAGE = 0x1000;
function pageUp(n) { return (n + PAGE - 1) & ~(PAGE - 1); }

// Memory map constants (challenge-independent for P1)
var STACK = 0x7f0000, STSZ = 0x20000;     // stack region (RW, non-exec)
var INBUF = 0x600000;                      // attacker input lands here (RW, non-exec)
var SENTINEL = 0xdead0000;                 // unmapped: an unexploited `ret` faults here

function runAsset(asset, payload, opts) {
  opts = opts || {};
  payload = payload || [];
  var uc = new M.Unicorn(M.ARCH_X86, M.MODE_64);
  try {
    var base = asset.base, image = b64ToBytes(asset.image);
    uc.mem_map(base, pageUp((asset.size || image.length) + PAGE), M.PROT_READ | M.PROT_EXEC);
    uc.mem_write(base, Array.prototype.slice.call(image));
    uc.mem_map(STACK, STSZ, M.PROT_READ | M.PROT_WRITE);
    uc.mem_map(INBUF, pageUp(payload.length + 64), M.PROT_READ | M.PROT_WRITE);
    uc.mem_write(INBUF, Array.prototype.slice.call(payload));

    var rsp = (STACK + STSZ - 0x100) & ~0xf;
    uc.reg_write(M.X86_REG_RSP, u64le(rsp));
    uc.reg_write(M.X86_REG_RDI, u64le(INBUF));         // arg0 = input pointer
    uc.reg_write(M.X86_REG_RSI, u64le(payload.length)); // arg1 = length
    uc.mem_write(rsp, u64le(opts.sentinel != null ? opts.sentinel : SENTINEL)); // saved RA

    var entry = asset.entry, win = asset.symbols.win;
    var err = null;
    // timeout MUST be 0: a non-zero timeout needs a timer thread this single-threaded
    // WASM build lacks (it aborts). We bound runaway loops with the instruction count.
    try { uc.emu_start(entry, win, 0, opts.maxInsns || 1000000); }
    catch (e) { err = '' + e; }
    var rip = bytesToU64(uc.reg_read(M.X86_REG_RIP, 8));
    var reached = (rip === BigInt(win));
    return {
      reachedWin: reached,
      rip: '0x' + rip.toString(16),
      win: '0x' + Number(win).toString(16),
      inbuf: '0x' + INBUF.toString(16),
      error: reached ? null : err
    };
  } finally { try { uc.close(); } catch (e) {} }
}

// P2: run a binary that does real I/O. The player's bytes are delivered through a
// read(0,...) syscall (so the kernel fills the buffer — nothing to self-corrupt),
// and the challenge prints the flag via write(1,...). We capture stdout and return
// it. Syscalls are intercepted with a HOOK_INSN on the `syscall` instruction.
function runIO(asset, stdin, opts) {
  opts = opts || {}; stdin = stdin || [];
  var uc = new M.Unicorn(M.ARCH_X86, M.MODE_64);
  try {
    var base = asset.base, image = b64ToBytes(asset.image);
    uc.mem_map(base, pageUp((asset.size || image.length) + PAGE), M.PROT_READ | M.PROT_EXEC);
    uc.mem_write(base, Array.prototype.slice.call(image));
    uc.mem_map(STACK, STSZ, M.PROT_READ | M.PROT_WRITE);
    var rsp = (STACK + STSZ - 0x100) & ~0xf;
    uc.reg_write(M.X86_REG_RSP, u64le(rsp));
    uc.mem_write(rsp, u64le(SENTINEL));

    var output = [], cursor = 0, exited = false, scErr = null;
    function rd(reg) { return bytesToU64(uc.reg_read(reg, 8)); }
    function wr(reg, v) { uc.reg_write(reg, u64le(v)); }
    uc.hook_add(M.HOOK_INSN, function () {
      try {
        var num = Number(rd(M.X86_REG_RAX) & 0xffffffffn);
        if (num === 0) {                                   // read(fd, buf, count)
          var ptr = Number(rd(M.X86_REG_RSI)), count = Number(rd(M.X86_REG_RDX));
          var n = Math.max(0, Math.min(count, stdin.length - cursor));
          if (n > 0) { uc.mem_write(ptr, stdin.slice(cursor, cursor + n)); cursor += n; }
          wr(M.X86_REG_RAX, n);
        } else if (num === 1) {                            // write(fd, buf, count)
          var p = Number(rd(M.X86_REG_RSI)), c = Number(rd(M.X86_REG_RDX));
          var bytes = uc.mem_read(p, c);
          for (var i = 0; i < bytes.length; i++) output.push(bytes[i] & 0xff);
          wr(M.X86_REG_RAX, c);
        } else if (num === 60 || num === 231) {            // exit / exit_group
          exited = true; uc.emu_stop();
        } else {
          wr(M.X86_REG_RAX, BigInt.asUintN(64, -38n));     // -ENOSYS
        }
      } catch (e) { scErr = '' + e; try { uc.emu_stop(); } catch (e2) {} }
    }, {}, 1, 0, M.X86_INS_SYSCALL);

    var entry = (asset.symbols && asset.symbols._start != null) ? asset.symbols._start : asset.entry;
    var err = null;
    try { uc.emu_start(entry, 0, 0, opts.maxInsns || 2000000); } catch (e) { err = '' + e; }
    var rip = bytesToU64(uc.reg_read(M.X86_REG_RIP, 8));
    var outStr = '';
    for (var j = 0; j < output.length; j++) outStr += String.fromCharCode(output[j]);
    return {
      output: outStr,
      outputHex: output.map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''),
      consumed: cursor, exited: exited,
      rip: '0x' + rip.toString(16),
      error: scErr || (exited ? null : err)
    };
  } finally { try { uc.close(); } catch (e) {} }
}

self.onmessage = function (e) {
  var msg = e.data || {};
  if (msg.type === 'init') {
    BASE = msg.base || '';
    try { importScripts(BASE + 'unicorn.js'); }
    catch (err) { self.postMessage({ type: 'error', error: 'importScripts unicorn.js: ' + err }); return; }
    try {
      MUnicorn().then(function (mod) { M = mod; self.postMessage({ type: 'ready', version: '' }); },
                      function (err) { self.postMessage({ type: 'error', error: 'MUnicorn factory: ' + err }); });
    } catch (err) { self.postMessage({ type: 'error', error: 'MUnicorn(): ' + err }); }
  } else if (msg.type === 'run') {
    var out;
    try { out = runAsset(msg.asset, msg.payload, msg.opts); }
    catch (err) { out = { error: 'run: ' + (err && err.message ? err.message : err) }; }
    self.postMessage({ type: 'result', id: msg.id, result: out });
  } else if (msg.type === 'runio') {
    var oio;
    try { oio = runIO(msg.asset, msg.stdin, msg.opts); }
    catch (err) { oio = { error: 'runio: ' + (err && err.message ? err.message : err) }; }
    self.postMessage({ type: 'result', id: msg.id, result: oio });
  }
};
