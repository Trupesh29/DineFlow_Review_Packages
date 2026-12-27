# M3-G-DEP-01: QR library

**Result: PASS. `qrcode.react` 4.2.0 is used, in the operations app only.**

| Check | Result |
|---|---|
| Existing suitable dependency | None |
| Licence | ISC; the bundled QR generator is MIT |
| Runtime dependencies | None. Peer: React 16.8 to 19 |
| Installed React | 19.3.1; types, build and tests pass |
| Install scripts | None |
| Network calls or `eval` in the module | None found |
| Known vulnerabilities (npm audit, 2026-12-23) | 0 |
| Published | 2024-12-11, not marked deprecated |
| Integrity | `sha512-QpgqWi8rD9DsS9EP3z7BT+5lY5SFhsqGjpgW5DY/i3mK4M9DTBNz3ErMi8BWYEfI3L0d8GIbGmcdFAS1uIRGjA==` |
| Lockfile change | 12 added lines, all for this package (`evidence/lockfile-delta.txt`) |
| Decoding | PNG, SVG, preview and print all read correctly |

An audit reports only published vulnerabilities; it does not prove there are none.

**Decoder, test only:** `jsqr` 1.4.0 with `pngjs` 7.0.0, installed outside the repository. Neither is in any project manifest.
