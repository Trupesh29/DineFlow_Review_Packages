# Test execution and coverage audit

Environment: Windows host, Node 24.13.1, pnpm 11.29.1, commit `f2f5fb0`. Commands were read from `package.json` before execution.

| Check | Exit | Independent result |
| --- | ---: | --- |
| `pnpm typecheck` | 0 | Workspace projects passed |
| `pnpm lint` | 0 | No reported lint errors |
| `pnpm build` | 0 | API/shared builds and two Vite builds passed |
| `pnpm test` | 0 | API 12, Guest 1, Operations 1: **14 passed** |
| `pnpm test:int` | 1 | Health 1 passed/2 failed; auth 12 skipped after DB setup timeout |
| Playwright / M1D Nginx harness | NOT RUN | Docker API denied; no live proxy |
| Frozen-lockfile install / empty-db migration | NOT RUN | No isolated Docker execution |

The auth integration suite uses a real Prisma service and includes negative auth/role cases, but this run supplies no passing evidence for those cases. The responsive Playwright test is one scenario with multiple assertions; historical results must be counted as one test. Build success does not validate live auth, database or routing. Reproduction of the failed integration run: start isolated PostgreSQL test service at 127.0.0.1:5435, verify target identity, apply migrations, then run `pnpm test:int`.
