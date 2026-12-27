# M1A — Compatibility Report

## Verdict: **PASS**

## Problems Discovered & Root-Cause Fixes Applied
1. **Prisma `latest` tag points to `8.0.0-rc.43`:** Pinned `prisma`, `@prisma/client`, and `@prisma/adapter-pg` explicitly to `7.10.1`.
2. **pnpm 11 strict lifecycle & peer policies:**
   - `@prisma/engines` and `prisma` build scripts were blocked by default (`ERR_PNPM_IGNORED_BUILDS`); resolved via `allowBuilds` in `pnpm-workspace.yaml` (keeping `@scarf/scarf: false`).
   - `react-router@8.5.4` required `@types/react >=19.2.0`; upgraded `@types/react` to `19.3.3` and `@types/react-dom` to `19.3.0`. `pnpm peers check` passes with zero unmet peers.
3. **TypeScript 6.0.3 + pnpm strict `node_modules`:**
   - Added explicit `"vite": "8.4.2"` to frontend `devDependencies`, `src/vite-env.d.ts`, `"allowImportingTsExtensions": true`, and `"types": ["vite/client"]` in `tsconfig.json`.
   - Replaced direct `express` `Response` import in `api-test` controller with Nest's `ServiceUnavailableException`.
4. **Vite `base` under `vite preview`:**
   - `command === 'build' ? '/ops/' : '/'` served `/` during `vite preview` (`command === 'serve'`), causing 404s on `/ops/assets/*`. Setting `base: '/guest/'` and `base: '/ops/'` unconditionally fixed production-preview routing.
5. **Port `5173` external collision:**
   - An existing `relay` app on the host was listening on `0.0.0.0:5173`. Guest preview was verified on `127.0.0.1:5175` without touching the user's `relay` process.

## Dependency Warnings
- `[WARN] 1 deprecated subdependencies found: whatwg-encoding@3.1.1` (transitive via `jsdom@26.1.0`, dev-only).
- Prisma CLI prints an informational update banner (`7.10.1 -> 8.0.0-rc.43`); intentionally ignored.
