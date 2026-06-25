#!/usr/bin/env python3
"""
build_challenge.py — Tier-2 CTF authoring pipeline.

Compiles a challenge's C++ to a REAL x86-64 image that runs on the in-browser
Unicorn CPU emulator, and emits a self-contained challenge asset (JSON):

    { arch, base, entry, image(base64), symbols{name:addr}, size }

We compile freestanding (no libc) and resolve relocations ourselves with a tiny
ELF64 linker, so no system ELF linker (lld/GNU ld) is required — only clang,
which is enough to emit relocatable x86-64 objects on any host (incl. macOS).

Usage:  build_challenge.py <challenge.cpp> <entry-symbol> [-o out.json] [--base 0x401000]
"""
import sys, os, json, base64, struct, subprocess, tempfile, argparse

# ---- ELF64 constants -------------------------------------------------------
SHT_SYMTAB, SHT_STRTAB, SHT_RELA, SHT_NOBITS = 2, 3, 4, 8
R = {0: 'NONE', 1: 'R64', 2: 'PC32', 4: 'PLT32', 10: 'R32', 11: 'R32S', 24: 'PC64'}

def compile_obj(src, opt='O2', pie=False):
    o = tempfile.NamedTemporaryFile(suffix='.o', delete=False).name
    # -fpie makes every code/data reference RIP-relative (PC32/PLT32 only, no absolute
    # R64/R32 relocs), so the image is position-independent and can be mapped at any base
    # with no fixup — that's what enables the PIE/ASLR leak challenges.
    pic_flags = ['-fpie', '-fPIE'] if pie else ['-fno-pic', '-fno-pie']
    cmd = ['clang++', '--target=x86_64-linux-gnu', '-' + opt, '-fno-inline',
           '-ffreestanding', '-fno-builtin', '-fno-exceptions', '-fno-rtti', '-fno-stack-protector',
           '-fcf-protection=none', '-fno-asynchronous-unwind-tables',
           '-c', src, '-o', o] + pic_flags
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr); raise SystemExit('compile failed')
    return o

class Sec:  # one ELF section we care about
    __slots__ = ('name', 'type', 'off', 'size', 'addralign', 'data', 'addr')

def parse_elf(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'\x7fELF' and b[4] == 2, 'not ELF64'
    (e_shoff,) = struct.unpack_from('<Q', b, 0x28)
    e_shentsize, e_shnum, e_shstrndx = struct.unpack_from('<HHH', b, 0x3a)
    shs = []
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        name, typ, flags, addr, soff, size, link, info, align, entsz = \
            struct.unpack_from('<IIQQQQIIQQ', b, off)
        shs.append((name, typ, soff, size, link, info, align, entsz))
    shstr_off = shs[e_shstrndx][2]
    def sname(n):
        e = b.index(b'\x00', shstr_off + n); return b[shstr_off + n:e].decode()
    secs = [{'name': sname(s[0]), 'type': s[1], 'off': s[2], 'size': s[3],
             'link': s[4], 'info': s[5], 'align': s[6] or 1, 'entsz': s[7]} for s in shs]
    return b, secs

def build(src, entry, base, opt='O2', pie=False):
    obj = compile_obj(src, opt, pie=pie)
    b, secs = parse_elf(obj)
    # lay out the allocatable sections (.text/.rodata/.data/.bss) at `base`
    order = ['.text', '.rodata', '.rodata.str1.1', '.data', '.bss']
    place, cur = {}, base
    def emit(sec, idx):
        nonlocal cur
        cur = (cur + sec['align'] - 1) & ~(sec['align'] - 1)
        place[idx] = cur
        cur += sec['size']
    laid = []
    for want in order:
        for i, s in enumerate(secs):
            if s['name'] == want and s['size'] and i not in place:
                emit(s, i); laid.append(i)
    # any other PROGBITS/NOBITS allocatable section we didn't name explicitly
    for i, s in enumerate(secs):
        if i in place: continue
        if s['name'].startswith(('.text', '.rodata', '.data', '.bss')) and s['size']:
            emit(s, i); laid.append(i)
    total = cur - base
    image = bytearray(total)
    for i in laid:
        s = secs[i]
        if s['type'] != SHT_NOBITS:
            image[place[i] - base: place[i] - base + s['size']] = b[s['off']:s['off'] + s['size']]
    # symbols
    symtab = next(s for s in secs if s['type'] == SHT_SYMTAB)
    strtab = secs[symtab['link']]
    def sym_name(n):
        e = b.index(b'\x00', strtab['off'] + n); return b[strtab['off'] + n:e].decode()
    syms, symaddr = [], {}
    nsym = symtab['size'] // 24
    for k in range(nsym):
        o = symtab['off'] + k * 24
        st_name, st_info, st_other, st_shndx, st_value, st_size = struct.unpack_from('<IBBHQQ', b, o)
        nm = sym_name(st_name)
        secidx = st_shndx
        addr = (place[secidx] + st_value) if secidx in place else None
        syms.append({'name': nm, 'shndx': secidx, 'value': st_value, 'addr': addr})
        if nm and addr is not None:
            symaddr[nm] = addr
    # relocations: for each .rela.X, patch section X
    reloc_count = 0
    for s in secs:
        if s['type'] != SHT_RELA:
            continue
        target_idx = s['info']
        if target_idx not in place:
            continue
        tbase = place[target_idx]
        n = s['size'] // 24
        for k in range(n):
            o = s['off'] + k * 24
            r_offset, r_info, r_addend = struct.unpack_from('<QQq', b, o)
            rtype = r_info & 0xffffffff
            rsym = r_info >> 32
            sy = syms[rsym]
            S = sy['addr']
            if S is None:
                raise SystemExit('unresolved external symbol: ' + sy['name'])
            P = tbase + r_offset                 # address being patched
            img_off = P - base
            t = R.get(rtype, rtype)
            if t in ('PC32', 'PLT32'):
                val = (S + r_addend - P) & 0xffffffff
                struct.pack_into('<I', image, img_off, val)
            elif t == 'R64':
                struct.pack_into('<Q', image, img_off, (S + r_addend) & 0xffffffffffffffff)
            elif t in ('R32', 'R32S'):
                struct.pack_into('<I', image, img_off, (S + r_addend) & 0xffffffff)
            elif t == 'PC64':
                struct.pack_into('<Q', image, img_off, (S + r_addend - P) & 0xffffffffffffffff)
            else:
                raise SystemExit('unhandled reloc type: ' + str(t))
            reloc_count += 1
    os.unlink(obj)
    if entry not in symaddr:
        raise SystemExit('entry symbol not found: ' + entry + ' (have: ' + ', '.join(sorted(symaddr)) + ')')
    return {
        'arch': 'x86-64', 'base': base, 'entry': symaddr[entry],
        'size': total, 'relocs': reloc_count, 'pie': bool(pie),
        'symbols': symaddr,
        'image': base64.b64encode(bytes(image)).decode(),
    }

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('entry')
    ap.add_argument('-o', '--out'); ap.add_argument('--base', default='0x401000'); ap.add_argument('--opt', default='O2')
    ap.add_argument('--pie', action='store_true', help='position-independent image (for PIE/ASLR leak challenges)')
    a = ap.parse_args()
    asset = build(a.src, a.entry, int(a.base, 0), a.opt, pie=a.pie)
    out = json.dumps(asset, indent=1)
    if a.out:
        open(a.out, 'w').write(out); print('wrote', a.out)
    else:
        # human summary to stderr, asset to stdout
        sys.stderr.write('base=0x%x entry=0x%x size=%d relocs=%d\nsymbols: %s\n' % (
            asset['base'], asset['entry'], asset['size'], asset['relocs'],
            ', '.join('%s=0x%x' % (k, v) for k, v in sorted(asset['symbols'].items(), key=lambda x: x[1]))))
        print(out)
