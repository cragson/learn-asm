#!/bin/sh
# Re-download the WASM engine builds learn-asm uses for its high-fidelity
# "WASM" engine, into this vendor/ folder. Run from anywhere:
#   sh vendor/fetch-engines.sh
# Pinned versions (Emscripten MODULARIZE builds by AlexAltea):
#   Keystone 0.9.2  — assembler   (keystone.js + keystone.wasm)
#   Capstone 5.0.9  — disassembler (capstone.js + capstone.wasm)
#   Unicorn  2.1.4  — CPU emulator (unicorn.js, self-contained: wasm embedded)
# After fetching, the app loads them entirely offline from vendor/.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
get() { echo "  $2"; curl -fSL --retry 3 "$1" -o "$DIR/$2"; }

get "https://cdn.jsdelivr.net/gh/AlexAltea/keystone.js@0.9.2/dist/keystone.js"   keystone.js
get "https://cdn.jsdelivr.net/gh/AlexAltea/keystone.js@0.9.2/dist/keystone.wasm" keystone.wasm
get "https://cdn.jsdelivr.net/gh/AlexAltea/capstone.js@5.0.9/dist/capstone.js"   capstone.js
get "https://cdn.jsdelivr.net/gh/AlexAltea/capstone.js@5.0.9/dist/capstone.wasm" capstone.wasm

# Unicorn (full CPU emulator, ~9 MB, self-contained: wasm embedded) — powers the
# Tier-2 CTF/pwn track, which runs REAL compiled x86-64 challenge binaries.
get "https://cdn.jsdelivr.net/npm/@alexaltea/unicorn-js@2.1.4/dist/unicorn.js"   unicorn.js

echo "Done. Vendored engines:"
ls -la "$DIR"/*.js "$DIR"/*.wasm 2>/dev/null
