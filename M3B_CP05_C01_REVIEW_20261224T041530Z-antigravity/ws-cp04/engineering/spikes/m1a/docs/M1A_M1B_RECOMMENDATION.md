# M1A — M1B Recommendation

**Verdict:** **M1A PASS — Ready for M1B approval**

## Recommendations for M1B
1. **Lock exact verified stack:** Node 24 LTS (`24.24.0` in CI/Docker), `pnpm@11.29.1`, `typescript@6.0.3`, `@nestjs/*@12.6.3`, `prisma`/`@prisma/client`/`@prisma/adapter-pg@7.10.1`, `pg@8.23.1`, `react@19.3.1`, `vite@8.4.2`, `tailwindcss@4.3.5`, `react-router@8.5.4`, `@tanstack/react-query@5.108.7`, `zustand@5.1.0`, `zod@4.6.7`, `socket.io@4.8.4`, `vitest@5.1.2`, `@playwright/test@1.66.0`.
2. **Preserve `pnpm-workspace.yaml` `allowBuilds` & `.npmrc` `strict-peer-dependencies=true`** so Prisma engines build cleanly without permitting arbitrary telemetry scripts.
3. **Keep `base: '/guest/'` and `base: '/ops/'`** in Vite configs (or behind a single same-origin reverse proxy) so production builds and `vite preview` behave identically.
4. **Port allocation:** Check `5173` before starting Guest dev server if `relay` is running, or assign Guest dev to `5175` / configurable port.
5. **Remaining M0 gates before M2:** `G01` (faculty rubric/team split), `G03` (static QR attestation & TTLs), `G04`/`G05` (demo billing & manager exception policy). M1B (monorepo, DB, health, CI) and M1C (staff auth + minimal shells) can proceed once M1B is authorized.
