/*
 * ctf-pwn-worker.js — Tier-2 CTF P3: write the exploit in REAL Python (pwntools-lite,
 * running on Pyodide), firing at the Unicorn-emulated process.
 *
 * Loads Pyodide + Unicorn in one worker. The Python `tube` (remote()) calls back into
 * JS (ctfRunHex) which runs the binary via runIO and returns its stdout — so
 *   io.send(b"A"*24 + p64(elf.sym.win)); print(io.recvall())
 * is genuinely Python driving a real x86-64 process.
 */
'use strict';
var M = null, CS = null, cs = null, py = null, curAsset = null, curRedact = null, curTokens = [], curSlide = 0;
var curFS = null, curCwd = '/';                       // per-challenge fake filesystem + cwd (OS layer)
var curFlag = '';                                     // flag emitted by the EMIT (0x1337) syscall (hypervisor)

// ---- Unicorn helpers (self-contained) -------------------------------------
function b64ToBytes(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function bytesToB64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
// A copy of the image with the FLAG bytes blanked, for disasm/read (so the player
// can inspect code & data but can't just read the flag statically — they must exploit).
function buildRedacted(asset, flag) {
  var img = b64ToBytes(asset.image).slice();
  if (flag) {
    var fb = []; for (var i = 0; i < flag.length; i++) fb.push(flag.charCodeAt(i) & 0xff);
    for (var i = 0; i + fb.length <= img.length; i++) {
      var m = true; for (var j = 0; j < fb.length; j++) { if (img[i + j] !== fb[j]) { m = false; break; } }
      if (m) { for (var j = 0; j < fb.length; j++) img[i + j] = 0x58; /* 'X' */ }
    }
  }
  return { base: asset.base, bytes: img };
}
// Capstone disassembly of the (redacted) image at addr -> text
function ctfDisasm(addr, n) {
  addr = Number(addr); n = Number(n) || 64;
  if (!cs || !curRedact) return '(disassembler unavailable)';
  var off = addr - curRedact.base;
  if (off < 0 || off >= curRedact.bytes.length) return '(no code mapped at 0x' + addr.toString(16) + ')';
  var end = Math.min(off + n, curRedact.bytes.length);
  var ins = cs.disasm(curRedact.bytes.subarray(off, end), addr) || [];
  if (!ins.length) return '(no instructions decoded at 0x' + addr.toString(16) + ')';
  return ins.map(function (i) {
    return '0x' + Number(i.address).toString(16) + ':  ' + i.mnemonic + (i.op_str ? ' ' + i.op_str : '');
  }).join('\n');
}
function u64le(v) { v = BigInt(v); var a = new Array(8); for (var i = 0; i < 8; i++) { a[i] = Number(v & 0xffn); v >>= 8n; } return a; }
function bytesToU64(arr) { var v = 0n; for (var i = 7; i >= 0; i--) v = (v << 8n) | BigInt(arr[i] & 0xff); return v; }
var PAGE = 0x1000; function pageUp(n) { return (n + PAGE - 1) & ~(PAGE - 1); }
var STACK = 0x7f0000, STSZ = 0x20000, SENTINEL = 0xdead0000;

function runIO(asset, stdin, opts) {
  opts = opts || {}; stdin = stdin || [];
  var uc = new M.Unicorn(M.ARCH_X86, M.MODE_64);
  try {
    var slide = curSlide || 0;                                    // PIE/ASLR load slide (0 = fixed)
    var base = asset.base + slide, image = b64ToBytes(asset.image);
    // Image is R+W+X: real binaries have writable .data/.bss (programs write their globals).
    // The NX/ROP lessons rely on the *stack* being non-executable, which it still is (RW below).
    uc.mem_map(base, pageUp((asset.size || image.length) + PAGE), M.PROT_READ | M.PROT_WRITE | M.PROT_EXEC);
    uc.mem_write(base, Array.prototype.slice.call(image));
    for (var ti = 0; ti < curTokens.length; ti++) uc.mem_write(curTokens[ti].addr + slide, curTokens[ti].bytes);   // per-session secrets
    uc.mem_map(STACK, STSZ, M.PROT_READ | M.PROT_WRITE);
    var rsp = (STACK + STSZ - 0x100) & ~0xf;
    uc.reg_write(M.X86_REG_RSP, u64le(rsp));
    uc.mem_write(rsp, u64le(SENTINEL));
    var output = [], cursor = 0, exited = false, scErr = null;
    var fds = {}, nextFd = 3, fs = curFS || {}, cwd = curCwd || '/';   // OS layer: fd table + fake FS
    var OS = (typeof self.CTFOS !== 'undefined') ? self.CTFOS : null;
    function rd(reg) { return bytesToU64(uc.reg_read(reg, 8)); }
    function wr(reg, v) { uc.reg_write(reg, u64le(v)); }
    function cstr(ptr) { ptr = Number(ptr); var s = ''; for (var i = 0; i < 4096; i++) { var b = uc.mem_read(ptr + i, 1)[0]; if (!b) break; s += String.fromCharCode(b); } return s; }
    function ptrArray(ptr) { ptr = Number(ptr); var a = []; for (var i = 0; i < 64; i++) { var p = Number(bytesToU64(uc.mem_read(ptr + i * 8, 8))); if (!p) break; a.push(cstr(p)); } return a; }
    function pushOut(str) { for (var i = 0; i < str.length; i++) output.push(str.charCodeAt(i) & 0xff); }
    function openPath(path) {
      var data = OS ? OS.readFile(path, cwd, fs) : null;
      if (data == null) return -2;                                    // ENOENT
      var bytes = []; for (var i = 0; i < data.length; i++) bytes.push(data.charCodeAt(i) & 0xff);
      var fd = nextFd++; fds[fd] = { bytes: bytes, pos: 0 }; return fd;
    }
    uc.hook_add(M.HOOK_INSN, function () {
      try {
        var num = Number(rd(M.X86_REG_RAX) & 0xffffffffn);
        if (num === 0) {                                              // read(fd, buf, count)
          var fd0 = Number(rd(M.X86_REG_RDI)), ptr = Number(rd(M.X86_REG_RSI)), count = Number(rd(M.X86_REG_RDX)), n;
          if (fd0 === 0) {                                            // stdin
            n = Math.max(0, Math.min(count, stdin.length - cursor));
            if (n > 0) { uc.mem_write(ptr, stdin.slice(cursor, cursor + n)); cursor += n; }
          } else if (fds[fd0]) {                                      // open file
            var f = fds[fd0]; n = Math.max(0, Math.min(count, f.bytes.length - f.pos));
            if (n > 0) { uc.mem_write(ptr, f.bytes.slice(f.pos, f.pos + n)); f.pos += n; }
          } else { wr(M.X86_REG_RAX, BigInt.asUintN(64, -9n)); return; }   // EBADF
          wr(M.X86_REG_RAX, n);
        } else if (num === 1) {                                       // write(fd, buf, count)
          var p = Number(rd(M.X86_REG_RSI)), c = Number(rd(M.X86_REG_RDX));
          var bytes = uc.mem_read(p, c);
          for (var i = 0; i < bytes.length; i++) output.push(bytes[i] & 0xff);
          wr(M.X86_REG_RAX, c);
        } else if (num === 2) { wr(M.X86_REG_RAX, openPath(cstr(rd(M.X86_REG_RDI)))); }      // open
        else if (num === 257) { wr(M.X86_REG_RAX, openPath(cstr(rd(M.X86_REG_RSI)))); }      // openat
        else if (num === 3) { delete fds[Number(rd(M.X86_REG_RDI))]; wr(M.X86_REG_RAX, 0); } // close
        else if (num === 59) {                                        // execve(path, argv, envp) -> fake shell
          var path = cstr(rd(M.X86_REG_RDI)), argv = ptrArray(rd(M.X86_REG_RSI)), bn = path.split('/').pop();
          if (OS && (bn === 'sh' || bn === 'bash' || bn === 'dash') && argv.length >= 3 && argv[1] === '-c') pushOut(OS.shell(argv[2], cwd, fs));
          wr(M.X86_REG_RAX, 0);                                      // system()-style: run the command and RETURN
        } else if (num === 0x1337) {                                // privileged EMIT: hypervisor reveals the flag
          for (var fi = 0; fi < curFlag.length; fi++) output.push(curFlag.charCodeAt(fi) & 0xff); output.push(10);
        } else if (num === 60 || num === 231) { exited = true; uc.emu_stop(); }
        else { wr(M.X86_REG_RAX, BigInt.asUintN(64, -38n)); }        // ENOSYS
      } catch (e) { scErr = '' + e; try { uc.emu_stop(); } catch (e2) {} }
    }, {}, 1, 0, M.X86_INS_SYSCALL);
    var entry = ((asset.symbols && asset.symbols._start != null) ? asset.symbols._start : asset.entry) + slide;
    try { uc.emu_start(entry, 0, 0, opts.maxInsns || 2000000); } catch (e) {}
    var out = [];
    for (var j = 0; j < output.length; j++) out.push(('0' + output[j].toString(16)).slice(-2));
    return out.join('');
  } finally { try { uc.close(); } catch (e) {} }
}

// the bridge handed to Python: stdin(hex) -> stdout(hex), running the real binary
function ctfRunHex(hex) {
  var stdin = []; for (var i = 0; i + 1 < hex.length; i += 2) stdin.push(parseInt(hex.substr(i, 2), 16));
  return runIO(curAsset, stdin, {});
}

self.onmessage = async function (e) {
  var msg = e.data || {};
  if (msg.type === 'init') {
    try {
      var bust = msg.v ? ('?v=' + msg.v) : '';            // our own changing files; vendor stays cached
      importScripts(msg.base + 'unicorn.js');
      importScripts(msg.base + 'capstone.js');
      importScripts('ctf-os.js' + bust);                 // pure FS + shell (resolved next to this worker)
      importScripts(msg.pyurl + 'pyodide.js');
      M = await MUnicorn();
      CS = await MCapstone({ locateFile: function (p) { return msg.base + p; } });
      try { cs = new CS.Capstone(CS.ARCH_X86, CS.MODE_64); } catch (e) { cs = null; }
      py = await loadPyodide({ indexURL: msg.pyurl });
      var src = await (await fetch(msg.pwnliteUrl + bust, { cache: 'no-store' })).text();
      py.FS.writeFile('pwn.py', src);
      py.runPython("import sys\nif '.' not in sys.path: sys.path.insert(0, '.')\nimport pwn");
      // --- sandbox hardening: a shared/pasted exploit must not be able to phone home ---
      // Everything past init runs on Unicorn (__ctfRunHex) + pure-Python pwnlite; nothing needs the
      // network or to spawn a worker. Pyodide's `import js` proxies this scope verbatim, so neuter every
      // egress + clean-scope-respawn vector now that init's own fetch/importScripts are done.
      ['fetch', 'WebSocket', 'XMLHttpRequest', 'EventSource', 'Request', 'Response',
       'RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport', 'Worker', 'SharedWorker']
        .forEach(function (k) { try { self[k] = function () { throw new Error('network/worker disabled in the CTF sandbox'); }; } catch (e) {} });
      try { self.importScripts = function () { throw new Error('importScripts disabled in the CTF sandbox'); }; } catch (e) {}
      try { if (self.navigator && self.navigator.sendBeacon) self.navigator.sendBeacon = function () { return false; }; } catch (e) {}
      self.postMessage({ type: 'ready' });
    } catch (err) { self.postMessage({ type: 'error', error: '' + (err && err.message ? err.message : err) }); }
  } else if (msg.type === 'exploit') {
    curAsset = msg.asset;
    curRedact = buildRedacted(curAsset, msg.flag);         // flag-blanked image for disasm/read
    curTokens = [];                                       // per-session random secrets (canary/cookie/slide/key)
    var rz = msg.randomize ? (msg.randomize.length != null ? msg.randomize : [msg.randomize]) : [];
    for (var ri = 0; ri < rz.length; ri++) {
      var z = rz[ri];
      if (curAsset.symbols && curAsset.symbols[z.symbol] != null) {
        var nb = z.bytes || 8, rb = new Uint8Array(nb);
        (self.crypto || crypto).getRandomValues(rb);
        curTokens.push({ addr: curAsset.symbols[z.symbol], bytes: Array.prototype.slice.call(rb) });
      }
    }
    curSlide = 0;                                          // per-session PIE/ASLR slide (page-aligned)
    if (curAsset.pie) {
      var sr = new Uint32Array(1); (self.crypto || crypto).getRandomValues(sr);
      curSlide = (0x10 + (sr[0] % 0x2b0)) * 0x1000;        // 0x10000 .. 0x2bf000, keeps image below the stack
    }
    curFS = msg.fs || null; curCwd = msg.cwd || '/';      // OS layer: the challenge's fake filesystem
    curFlag = msg.flag || '';                             // for the EMIT (0x1337) hypervisor syscall
    self.__ctfRunHex = ctfRunHex;                          // exposed to Python via `from js import`
    self.__ctfSymbols = JSON.stringify(curAsset.symbols);
    self.__ctfImageB64 = bytesToB64(curRedact.bytes);
    self.__ctfBase = curAsset.base;
    self.__ctfDisasm = ctfDisasm;
    // kernel-pwn challenges run on the SAME runIO tube as everything else; the driver reads request
    // records from stdin and pwn.k (a tube wrapper) speaks that protocol — no bespoke FFI needed.
    var preamble = "import pwn\nfrom js import __ctfRunHex, __ctfSymbols, __ctfImageB64, __ctfBase, __ctfDisasm\n" +
                   "pwn._set_runtime(__ctfRunHex, str(__ctfSymbols), str(__ctfImageB64), int(__ctfBase), __ctfDisasm)\n" +
                   "pwn.k._io = None\n";   // each run boots a fresh kernel session (no stale tube state carried over)
    var outBuf = '';
    try {
      // byte-accurate stdout/stderr (preserves newlines exactly — `batched` mode is
      // line-buffered and strips them, which concatenated consecutive print()s).
      var decO = new TextDecoder(), decE = new TextDecoder();
      py.setStdout({ write: function (buf) { outBuf += decO.decode(buf, { stream: true }); return buf.length; } });
      py.setStderr({ write: function (buf) { outBuf += decE.decode(buf, { stream: true }); return buf.length; } });
      await py.runPythonAsync(preamble + msg.script);
      self.postMessage({ type: 'exresult', id: msg.id, stdout: outBuf, error: null });
    } catch (err) {
      self.postMessage({ type: 'exresult', id: msg.id, stdout: outBuf, error: '' + (err && err.message ? err.message : err) });
    } finally { try { py.setStdout(); py.setStderr(); } catch (e) {} }
  } else if (msg.type === 'reset') {
    // explicit "reset target": drop the kernel session tube + clear the user's interpreter globals
    try {
      if (py) py.runPython("import pwn\npwn.k._io = None\nfor _n in [x for x in list(globals()) if not x.startswith('__') and x != 'pwn']:\n    del globals()[_n]");
    } catch (e) {}
    self.postMessage({ type: 'resetdone', id: msg.id });
  }
};
