"""
pwnlite — a tiny pwntools-compatible shim for the in-browser Tier-2 CTF.

The exploit you write here is the same code you'd write against a real binary:
    from pwn import *
    io = remote(); elf = ELF()
    io.send(b"A"*24 + p64(elf.sym.win))
    print(io.recvall())

The "tube" is bound (by the host) to the Unicorn-emulated process: send() buffers
stdin, the first recv() runs the binary with that stdin and captures its stdout.
Pure Python (no native deps) so it runs in Pyodide and is unit-testable on CPython.
"""
import json

# Injected by the host (browser worker, or a test).
_RUNNER = None        # callable(stdin_hex: str) -> stdout_hex: str
_SYMBOLS = {}         # {name: addr}
_IMAGE = b''          # the binary image (FLAG bytes redacted, so read() can't cheat)
_BASE = 0             # load address of _IMAGE
_DISASM = None        # callable(addr:int, n:int) -> str  (Capstone, in the worker)

def _set_runtime(runner, symbols_json, image_b64='', base=0, disasm_fn=None):
    global _RUNNER, _SYMBOLS, _IMAGE, _BASE, _DISASM
    import base64 as _b64
    _RUNNER = runner
    _SYMBOLS = json.loads(symbols_json) if isinstance(symbols_json, str) else dict(symbols_json)
    _IMAGE = _b64.b64decode(image_b64) if image_b64 else b''
    _BASE = int(base)
    _DISASM = disasm_fn

# ---- packing ---------------------------------------------------------------
def p64(x): return (int(x) & 0xFFFFFFFFFFFFFFFF).to_bytes(8, 'little')
def p32(x): return (int(x) & 0xFFFFFFFF).to_bytes(4, 'little')
def p16(x): return (int(x) & 0xFFFF).to_bytes(2, 'little')
def p8(x):  return (int(x) & 0xFF).to_bytes(1, 'little')
def u64(b): return int.from_bytes(bytes(b), 'little')
def u32(b): return int.from_bytes(bytes(b), 'little')

def _tobytes(x):
    if isinstance(x, (bytes, bytearray)): return bytes(x)
    if isinstance(x, int): return p64(x)
    if isinstance(x, str): return x.encode('latin1')
    if isinstance(x, (list, tuple)):          # pwntools flattens lists/tuples
        out = bytearray()
        for e in x: out += _tobytes(e)
        return bytes(out)
    raise TypeError('cannot convert %r to bytes' % type(x))

def flat(*args, **kw):
    """flat(a, b, ...) concatenates; flat({off: data}) places data at offsets."""
    filler = _tobytes(kw.get('filler', b'A'))
    if len(args) == 1 and isinstance(args[0], dict):
        out = bytearray()
        for off in sorted(args[0]):
            chunk = _tobytes(args[0][off])
            if off > len(out):
                out += (filler * (off - len(out) + len(filler)))[:off - len(out)]
            out[off:off + len(chunk)] = chunk
        return bytes(out)
    out = bytearray()
    for a in args:
        out += _tobytes(a)
    return bytes(out)

# ---- cyclic (De Bruijn) ----------------------------------------------------
_ALPHA = b'abcdefghijklmnopqrstuvwxyz'
def _de_bruijn(alphabet=_ALPHA, n=4):
    k = len(alphabet); a = [0] * (k * n); seq = []
    def db(t, p):
        if t > n:
            if n % p == 0:
                seq.extend(a[1:p + 1])
        else:
            a[t] = a[t - p]; db(t + 1, p)
            for j in range(a[t - p] + 1, k):
                a[t] = j; db(t + 1, t)
    db(1, 1)
    return bytes(alphabet[i] for i in seq)

def cyclic(length, n=4):
    seq, out = _de_bruijn(n=n), bytearray()
    while len(out) < length:
        out += seq
    return bytes(out[:length])

def cyclic_find(sub, n=4):
    if isinstance(sub, int): sub = p32(sub)[:n] if n <= 4 else p64(sub)[:n]
    sub = _tobytes(sub)[:n]
    full = cyclic(len(_de_bruijn(n=n)), n)
    return full.find(sub)

# ---- ELF (symbols only, from the asset) ------------------------------------
class _Sym:
    def __init__(self, d): object.__setattr__(self, '_d', d)
    def __getattr__(self, k):
        d = object.__getattribute__(self, '_d')
        if k in d: return d[k]
        raise AttributeError(k)
    def __getitem__(self, k): return self._d[k]

class ELF:
    def __init__(self, *a, **k):
        self.symbols = dict(_SYMBOLS)
        self.sym = _Sym(self.symbols)
        self.plt = _Sym(self.symbols)
        self.got = _Sym(self.symbols)
        self.address = _BASE
    def read(self, addr, n):                # raw bytes (FLAG region is redacted)
        o = int(addr) - _BASE
        if o < 0 or o >= len(_IMAGE): return b''
        return _IMAGE[o:o + n]
    def disasm(self, addr, n=64):           # disassemble code at a symbol/address
        return disasm(addr, n)
    def hexdump(self, addr, n=64):          # hexdump data at a symbol/address
        return hexdump(self.read(addr, n), int(addr))

def disasm(addr, n=64):
    """Disassemble n bytes at addr (Capstone). e.g. print(disasm(elf.sym.vuln, 64))."""
    if _DISASM is None: return '(disassembler unavailable)'
    return _DISASM(int(addr), int(n))

def hexdump(data, begin=0, width=16):
    """Classic offset/hex/ASCII dump. e.g. print(hexdump(elf.read(elf.sym.arr, 80), elf.sym.arr))."""
    data = bytes(data) if isinstance(data, (bytes, bytearray)) else _tobytes(data)
    lines = []
    for i in range(0, len(data), width):
        chunk = data[i:i + width]
        hexs = ' '.join('%02x' % b for b in chunk).ljust(width * 3 - 1)
        asc = ''.join(chr(b) if 32 <= b < 127 else '.' for b in chunk)
        lines.append('%08x  %s  |%s|' % (begin + i, hexs, asc))
    return '\n'.join(lines) if lines else '(empty)'

# ---- tube (bound to the emulated process) ----------------------------------
# Interactive model: each new send() re-runs the (deterministic) binary with the
# full accumulated stdin and captures all stdout. The read cursor persists, so a
# leak -> compute -> send loop works:  io.recvuntil(b'leak: '); c = u64(io.recv(8));
# io.send(b'A'*40 + p64(c) + ...). The per-session random canary is held fixed
# across re-runs by the engine, so the leaked value matches what gets checked.
class tube:
    def __init__(self):
        self._in = bytearray(); self._out = b''; self._pos = 0; self._dirty = True
    def send(self, data): self._in += _tobytes(data); self._dirty = True
    def sendline(self, data=b''): self._in += _tobytes(data) + b'\n'; self._dirty = True
    def _run(self):
        if self._dirty:
            if _RUNNER is None: raise RuntimeError('pwnlite: no runtime bound')
            self._out = bytes.fromhex(_RUNNER(self._in.hex())); self._dirty = False
    def recv(self, n=4096):
        self._run(); chunk = self._out[self._pos:self._pos + n]; self._pos += len(chunk); return chunk
    def recvall(self):
        self._run(); chunk = self._out[self._pos:]; self._pos = len(self._out); return chunk
    def recvline(self):
        self._run(); i = self._out.find(b'\n', self._pos)
        if i < 0: return self.recvall()
        line = self._out[self._pos:i + 1]; self._pos = i + 1; return line
    def recvuntil(self, delim):
        self._run(); delim = _tobytes(delim); i = self._out.find(delim, self._pos)
        if i < 0: return self.recvall()
        end = i + len(delim); chunk = self._out[self._pos:end]; self._pos = end; return chunk
    def interactive(self):
        import sys; sys.stdout.write(self.recvall().decode('latin1'))
    def close(self): pass

def remote(*a, **k): return tube()
def process(*a, **k): return tube()

# ---- kernel-pwn: drive a driver via its syscall ABI over the standard tube -----------------
# The driver reads fixed 64-byte request records from stdin and replies on stdout; `k` wraps that
# protocol. k.syscall(num,a1,a2,a3) -> rax; k.ubuf is your userland buffer (k.write/k.read fill and
# read it); k.recvall() returns the kernel's output (incl. the flag, if the hypervisor EMITted it).
class _Kernel:
    def __init__(self): self._io = None
    @property
    def ubuf(self): return _SYMBOLS.get('ubuf', 0)
    def _t(self):
        if self._io is None: self._io = tube()
        return self._io
    def _rec(self, op, a, b, c, data=b''):
        return p64(op) + p64(a) + p64(b) + p64(c) + _tobytes(data).ljust(32, b'\x00')[:32]
    def syscall(self, num, a1=0, a2=0, a3=0):
        io = self._t(); io.send(self._rec(0, int(num), int(a1), int(a2), b'')); return u64(io.recv(8))
    def fire(self, num, a1=0, a2=0, a3=0):                 # fire-and-forget: no reply, no re-run (batches into one)
        self._t().send(self._rec(3, int(num), int(a1), int(a2), b'')); return self
    def syscall_faulted(self, num, a1=0, a2=0, fault=b'', fault_off=0):   # a syscall + the fault-handler response it blocks for
        io = self._t(); io.send(self._rec(0, int(num), int(a1), int(a2), b''))
        fb = _tobytes(fault); io.send(self._rec(1, int(fault_off), len(fb), 0, fb)); return u64(io.recv(8))
    def write(self, data, off=0):                          # writes the buffer in <=32-byte records (the ABI's data field)
        d = _tobytes(data); io = self._t(); n = len(d); i = 0
        while True:
            c = d[i:i+32]; io.send(self._rec(1, int(off)+i, len(c), 0, c)); io.recv(8); i += 32
            if i >= n: break
        return self
    def read(self, n, off=0):
        io = self._t(); io.send(self._rec(2, int(off), int(n), 0, b'')); return io.recv(int(n))
    def recvall(self): return self._t().recvall()

k = _Kernel()

def log_info(*a):  print('[*]', *a)
def log_success(*a): print('[+]', *a)
