# Third-party engines bundled in `vendor/`

learn-asm runs entirely in the browser and bundles the engines below under
`vendor/` so it works offline. Each is the work of its respective authors and is
distributed under **its own license** — not the MIT license that covers
learn-asm's own code (see [`/LICENSE`](../LICENSE)). The engine builds are
included **unmodified**; the complete license text for each is available at its
upstream project, linked below.

| Engine | Version | License | Upstream |
| --- | --- | --- | --- |
| Unicorn | 2.1.4 | GPL-2.0 | https://github.com/unicorn-engine/unicorn |
| Keystone | 0.9.2 | GPL-2.0 | https://github.com/keystone-engine/keystone |
| Capstone | 5.0.9 | BSD-3-Clause | https://github.com/capstone-engine/capstone |
| Pyodide | 0.28 | MPL-2.0 | https://github.com/pyodide/pyodide |

## Files

- **`vendor/unicorn.js`** — Unicorn CPU emulator (GPL-2.0). © Nguyen Anh Quynh and the Unicorn contributors.
- **`vendor/keystone.js`, `vendor/keystone.wasm`** — Keystone assembler (GPL-2.0). © Nguyen Anh Quynh and the Keystone contributors.
- **`vendor/capstone.js`, `vendor/capstone.wasm`** — Capstone disassembler (BSD-3-Clause). © Nguyen Anh Quynh and the Capstone contributors.
- **`vendor/pyodide/*`** — Pyodide (MPL-2.0), which itself bundles CPython (PSF License Agreement) and additional packages under their respective licenses. © the Pyodide development team and contributors.

## Notes

- These engines are redistributed in their **original, unmodified** compiled form.
  Modifying the GPL-licensed builds (Unicorn, Keystone) would trigger copyleft
  obligations — keep them as upstream releases.
- For the full license texts, see the upstream repositories above. To vendor them
  locally for stricter redistribution compliance, copy each project's
  `LICENSE`/`COPYING` into `vendor/<engine>/`.
