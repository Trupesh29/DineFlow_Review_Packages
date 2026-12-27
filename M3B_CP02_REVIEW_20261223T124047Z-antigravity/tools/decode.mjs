// Independent decoder for tests: jsqr 1.4.0 on pixels read by pngjs 7.0.0. Not part of the application.
import { createRequire } from 'node:module'; const req = createRequire(import.meta.url); const { PNG } = req('pngjs'); const m = req('jsqr'); const jsQR = m.default ?? m;
export function decode(png) { const { data, width, height } = PNG.sync.read(png); return jsQR(new Uint8ClampedArray(data), width, height, { inversionAttempts: 'dontInvert' })?.data ?? null; }
