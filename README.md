<h1 align="center">
	⚙️ learn-asm
	<br>
	<br>
	<img src="https://img.shields.io/badge/ISAs-x86_·_x64_·_ARM_·_MIPS_·_PowerPC-00B0F8"/>
	<img src="https://img.shields.io/badge/runs-100%25_client--side-3fb950"/>
	<img src="https://img.shields.io/badge/works-offline-F8B000"/>
	<img src="https://img.shields.io/badge/dependencies-0-FF3131"/>
</h1>

learn-asm teaches you assembly by making you *write* it — then run, debug, and optimize it, entirely in your browser.

Pick an instruction set, implement a small function in real assembly, and watch it run against test cases. When it breaks, single-step through it and watch the registers, flags, stack and memory change one instruction at a time.

Everything happens in your tab. **No account, no install, no build step, and nothing ever runs on a server** — so it also works fully offline. Five real instruction sets, real calling conventions, real machine code, on a ladder that runs from *add two numbers* to cycle-golf puzzles and a full binary-exploitation track.

Built as a single, dependency-free static site. Just open `index.html`.

<p align="center">
	<img src="assets/preview-asm.png" width="840" alt="learn-asm: implementing CRC-32 in x86 with the live register, flag, stack, memory and machine-code debugger"/>
</p>

## Highlights

- **Five instruction sets** — x86, x86-64, ARM (AArch32), MIPS32 and PowerPC, each with its real calling conventions
- **A real debugger** — single-step or run-to-end, with live registers (changed ones lit up), flags, and hex views of the stack and memory
- **Real machine code** — the assembled bytes and disassembly, from the actual Keystone + Capstone engines, loaded on demand
- **Cycle Wars** — optimization golf: beat a cycle budget for 🥉 → 🥈 → 🥇. Correct always passes; the medal is the clever bit
- **Capture the flag** — a real x86-64 binary plus a real Python exploit, sandboxed in your tab. Flags are earned, never gifted
- **Sandboxed by design** — guest code runs in a bounds-checked VM, metered against runaway loops, with no `eval` and no way out of the page
- **Shareable** — one click copies a link that reproduces your exact code; opening one shows a review-before-load preview first
- **Yours, privately** — every byte stays on your machine

## Debug every instruction

Pick a test case and press **Step**. The right panel shows your registers — the ones that just changed lit up — the flags you set, and live hex+ASCII views of the stack and argument memory. Load the optional WebAssembly engines and the machine-code panel upgrades to real assembled bytes and real disassembly.

## Optimize like it's 1995

**Cycle Wars** is for the demoscene in you. Every puzzle carries a *par* — a cycle budget — and grades your solution 🥉 correct · 🥈 close · 🥇 beat par. A loop will pass; the clever trick wins. The VM is integer-only, just like the consoles that inspired it, so the math is honest fixed-point and bit-twiddling.

## Capture the flag

The CTF track shows you a vulnerable program's source, compiles it to a **real x86-64 binary**, and hands you a Python prompt to exploit it:

```python
from pwn import *
elf = ELF(); io = remote()
io.send(b"A"*24 + p64(elf.sym.win))
print(io.recvall().decode())          # -> the flag
```

Real NX, real ROP, real RIP control — running on **Unicorn** (a CPU emulator) and **Pyodide** (CPython), entirely in your browser. The ladder climbs from stack smashes and ROP through format strings and heap bugs all the way to kernel exploitation, and the exploits you write transfer almost verbatim to a real CTF.

<p align="center">
	<img src="assets/preview-ctf.png" width="840" alt="The CTF track: a kernel type-confusion challenge with the target source, exploit editor, symbol table and live output log"/>
</p>

## Runs anywhere, trusts no one

There is no backend. The host only ever serves static files; all assembling, execution and debugging happen inside your browser, in a sandbox a buggy or malicious snippet can't escape. That's the whole safety model — and why it deploys to any static host, or runs straight from disk.

## Run it

```bash
# just open it — the exercises + debugger work straight from the file system
open index.html

# or serve it (needed for the CTF track's worker), still 100% local:
python3 -m http.server 8000      # -> http://localhost:8000
```

> [!TIP]
> Deploy by copying the folder to any static host — GitHub Pages, Netlify, S3, nginx.
> On GitHub Pages, add an empty `.nojekyll` file so the vendored engines are served as-is.

## How it works

A from-scratch multi-ISA assembler and emulator, written in vanilla JavaScript, runs and debugs your code. An optional WebAssembly toolchain (Keystone + Capstone) adds real bytes and disassembly; the CTF track adds Unicorn and Pyodide. Everything is vendored — no build, no dependencies, no network at runtime. `zsh test/run-tests.sh` assembles and runs every reference solution on every ISA against every test case.

## License

First-party code is **MIT** — see [`LICENSE`](LICENSE). The bundled engines keep their own licenses: Unicorn & Keystone (GPL-2.0), Capstone (BSD-3-Clause), Pyodide (MPL-2.0) — see [`vendor/NOTICE.md`](vendor/NOTICE.md).

Because everything runs client-side, the CTF flags necessarily live in the shipped code — learn-asm is a playground to *learn* exploitation, not a scored competition.

<br>

<p align="center"><sub>made with ❤️ by cragson</sub></p>
