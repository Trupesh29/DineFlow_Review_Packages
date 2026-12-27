# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\visit-journey.spec.ts >> @journey one printed code, two parties, nothing carried over
- Location: tests\e2e\m3b\visit-journey.spec.ts:59:1

# Error details

```
Error: Cannot find module 'pngjs'
Require stack:
- F:\DineFlow-Review-Packages\M3B_CP05_C01_REVIEW_20261224T041530Z-antigravity\tools\decode.mjs
```

# Test source

```ts
  1 | // Independent decoder for tests: jsqr 1.4.0 on pixels read by pngjs 7.0.0. Not part of the application.
  2 | import { createRequire } from 'node:module'; const req = createRequire(import.meta.url); const { PNG } = req('pngjs'); const m = req('jsqr'); const jsQR = m.default ?? m;
  3 | export function decode(png) { const { data, width, height } = PNG.sync.read(png); return jsQR(new Uint8ClampedArray(data), width, height, { inversionAttempts: 'dontInvert' })?.data ?? null; }
  4 | 
    |     ^ Error: Cannot find module 'pngjs'
```