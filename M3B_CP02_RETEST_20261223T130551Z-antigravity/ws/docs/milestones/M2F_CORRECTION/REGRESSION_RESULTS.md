# M2F Correction Regression Results (`c9d55c6`)

| Check | Scope | Result | Run ID / Notes |
| --- | --- | --- | --- |
| `pnpm typecheck` | All 7 workspace projects | PASS | `c9d55c6` |
| `pnpm lint` | `eslint apps packages` | PASS | `0` errors, `0` warnings |
| `pnpm build` | `contracts`, `api-client`, `ui`, `api`, `guest`, `operations` | PASS | `c9d55c6` |
| `pnpm test` | Unit & component tests | PASS | 34/34 API + 1/1 Guest + 1/1 Operations (36/36) |
| `pnpm test:dev-config` | Local env, proxy, seed wrapper | PASS | 7/7 |
| `node --test scripts/verification/harness-safety.test.mjs` | Ownership & fail-closed DB harness | PASS | 11/11 |
| `node scripts/verification/verify-m2b-upgrade.mjs` | M1B->M2F+A06 upgrade & SQL constraints | PASS | `ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED` |
| `node scripts/verification/verify-m2f-upgrade.mjs` | Populated M2E->M2F+A06 upgrade & A06 FK | PASS | `20261216T074834Z-fa33e187` |
| `pnpm test:int` | Standard-order PostgreSQL integration | PASS | 8/8 files, 45/45 tests |
| `node scripts/verification/run-int-tests-altorder.mjs` | Reverse-order PostgreSQL integration (`M2F->Health`) | PASS | 8/8 files, 45/45 tests (`20261216T075216Z-b93811bd`) |
| `pnpm verify:ramanam` | Ramanam dataset & UI identity | PASS | `c9d55c6` |
| `pnpm verify:m2c:ramanam` | M2C QR + POS ordering (`₹745.50`) | PASS | `20261216T075045Z-7a00f6fe` |
| `pnpm verify:m2d:ramanam` | M2D KDS, serving, requests, Socket.IO | PASS | `20261216T075106Z-79581345` |
| `pnpm verify:m2e:ramanam` | M2E checkout, settlement, receipts (`₹1,102.50` / T1 `74550`, T2 `17850`) | PASS | `c9d55c6` |
| `pnpm verify:m2f:ramanam` | M2F corrections, staff cancel, recovery, closure, turnover | PASS | `20261216T075555Z-d70a3405` |
| `pnpm verify:m1` | M1A realtime & foundation regression | PASS | `20261216T075617Z-3d85ebd3` |

## Retained Screenshot Checksums (`20261216T075555Z-d70a3405`)

- `m2f-cashier-recovery-390.png`: `09FA36E09B1F6207B6F8BAD40ADF662461ED043EC0CCF7F40FEBD0F13BCE3400`
- `m2f-cashier-recovery-desktop.png`: `DB36C9C9F10FD6B8B8DDDC9FB5E70D20C9A1C2204AD3652C1DF2890E32B68338`
- `m2f-kitchen-blocked-desktop.png`: `79C29E114E79817FAE30399CC39C150782275701D023BC3BEC335119C0669F0D`
- `m2f-manager-post-prep-cancel-desktop.png`: `7C74BDEC2C0ACAF7BC60E29A15FC5CD087832EB5E88C220DF2B0835DC2B8F8C0`
- `m2f-waiter-cleaning-desktop.png`: `9DC629CC163539C6D370BFA19D83CD4263316894B342F808FF03AC7262C87DD5`
- `m2f-waiter-queued-cancel-desktop.png`: `0EBD5EC82F357C83C6F98AE735139F499A96B5077CD4F9F2847823460068A29D`
- `m2f-waiter-turnover-390.png`: `F48E53C655CA765065AD6745B70BFF55BED2E580C9ED6CE7E7627D1957509660`
