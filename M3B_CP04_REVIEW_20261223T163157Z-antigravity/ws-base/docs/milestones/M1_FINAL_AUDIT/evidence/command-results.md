# Independent command results, 2026-12-13

Commit `f2f5fb04832e34ea2f4fdad368dc9b764641a611`; Windows host Node `v24.13.1`, pnpm `11.29.1`.

- `pnpm typecheck`: exit 0; contracts, UI, api-client, API, guest and operations complete.
- `pnpm lint`: exit 0; no errors printed.
- `pnpm build`: exit 0; Guest JS 300.31 kB/CSS 8.08 kB, Operations JS 403.61 kB/CSS 14.00 kB.
- `pnpm test`: exit 0; API 12/12, Guest 1/1, Operations 1/1.
- `pnpm test:int`: exit 1; health 1 passed, 2 failed (readiness 503 and Prisma timeout); auth suite 12 skipped because seed's first Prisma upsert timed out.
- `docker ps --format '{{.Names}} {{.Ports}}'`: Docker API permission denied at the Windows named pipe.
- `git status --short` before audit: `?? engineering/`, `?? tools/`.

No credentials, cookies or session tokens are included.
