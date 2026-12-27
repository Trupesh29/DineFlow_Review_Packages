# Reference provenance (E02–E04), redacted

No raw reference values, table identifiers, emails or tokens are reproduced. Indexes and short blob IDs refer to the PUB-04D3 `OWNER_DECISION_LEDGER.md`. Images were **not** re-opened in this run. Values were inferred from source code and committed test code only.

## E02: Loopback guest-table destination (12 images)
| Index | Blob | Path (first reachable) | In HEAD |
|---|---|---|---|
| 97 | e1a1d9ed7d8f | docs/milestones/M2A/screenshots/m2a-owner-tables-1440.png | yes |
| 98 | 5d2bf5893ebd | docs/milestones/M2A/screenshots/m2a-owner-tables-390.png | yes |
| 100 | 777b07b3e477 | docs/milestones/M2A_INDEPENDENT_ACCEPTANCE/screenshots/m2a-owner-tables-1440.png | yes |
| 101 | 3656b608045b | docs/milestones/M2A_INDEPENDENT_ACCEPTANCE/screenshots/m2a-owner-tables-390.png | yes |
| 110 | 492c4f7a99b1 | docs/milestones/M2B_INDEPENDENT_ACCEPTANCE/screenshots/m2a-owner-tables-1440.png | yes |
| 111 | 0aa933a88b58 | docs/milestones/M2B_INDEPENDENT_ACCEPTANCE/screenshots/m2a-owner-tables-390.png | yes |
| 303 | 4248c08b949a | docs/milestones/M2G/evidence/screenshots/resp-owner-1920.png | yes |
| 314 | dd5bc5503784 | docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/screenshots/resp-owner-1920.png | yes |
| 325 | 30922d24c0cd | docs/milestones/M2H/evidence/screenshots/resp-owner-1920.png | yes |
| 331 | 10dd1ed29b1b | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M1-20261214T164727Z-6e06b7b8/screenshots/m1c-owner-desktop.png | yes |
| 353 | 841f0722b400 | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/screenshots/m2a-owner-tables-1440.png | yes |
| 354 | 6179a156b4cf | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/screenshots/m2a-owner-tables-390.png | yes |

**Source semantics**
- **Route:** `apps/guest/src/app/App.tsx` defines `/guest/table/:qrId`. On the server, `apps/api/src/modules/sessions/sessions.controller.ts` handles `GET guest/tables/:qrId`.
- **How the id is made:** `apps/api/src/modules/restaurant/restaurant.service.ts`, `generateQrIdentifier()`, returns `tbl_` plus 12 random bytes in base64url. `apps/api/src/database/seed.ts` uses the same scheme, so every seed creates new ids. No fixed id is committed in the seed data.
- **Rotation:** `POST tables/:id/rotate-qr` replaces the id and writes an audit entry (`admin.table.qr_rotated`).
- **Exposure:** a demo script (`scripts/verification/m2g/demo-ramanam-start.mjs`) can print table links on a LAN or custom origin, so the same kind of id can be served beyond loopback.

| | |
|---|---|
| **Established** | The links are loopback. The ids are random per seed, not secrets committed in source, and can be rotated. No embedded session token or personal data appears in the route itself. |
| **Not established** | Whether any database that issued these ids still exists or is reachable. Whether the ids were rotated. No database was queried. |
| **Risk** | Low. It becomes material only if a database that issued these ids is later served on a network without rotating them. |
| **Conclusion** | OWNER_CONFIRMATION_REQUIRED. The owner confirms that those databases were disposable or destroyed (or rotates the QR ids before any networked demo), then accepts or redacts. |

## E03: Provisional guest correlation reference (6 images)
| Index | Blob | Path | In HEAD |
|---|---|---|---|
| 123 | 40bb7045d2d9 | docs/milestones/M2C/screenshots/ramanam-guest-pending-390.png | yes |
| 124 | e066f11b4d4a | docs/milestones/M2C/screenshots/ramanam-guest-pending-390.png (older version) | **no, history only** |
| 130 | a7a58c9e8b9e | docs/milestones/M2C/screenshots/ramanam-waiter-inbox-1440.png | yes |
| 131 | 8ba2f7145ad7 | docs/milestones/M2C/screenshots/ramanam-waiter-inbox-1440.png (older version) | **no, history only** |
| 362 | 9c199a364798 | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/screenshots/m2c-guest-provisional-390.png | yes |
| 363 | 8cbf02e3e726 | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/screenshots/m2c-waiter-inbox-1440.png | yes |

**Source semantics** (`apps/api/src/modules/sessions/sessions.service.ts`)
- `generateCorrelationRef()` produces `DF-` plus 4 characters from a 32-character alphabet.
- `PROVISIONAL_TTL_MS = 15 min`; `APPROVED_TTL_MS = 8 h`; `BOOTSTRAP_TTL_MS = 30 min`. Stale credentials are expired before new ones are issued.
- The correlation reference is only carried through for display and audit (auth guard, orders). No `where` lookup uses it. The guest credential is stored as a SHA-256 hash.

| | |
|---|---|
| **Established** | It is a short, non-authenticating display code. The screenshots come from committed browser-verification runs against Ramanam test databases. |
| **Not established** | Proof that these six specific credentials actually expired or were revoked. |
| **Risk** | Very low. |
| **Conclusion** | OWNER_CONFIRMATION_REQUIRED (accept recommended). Two of the six cannot be removed by editing HEAD. |

## E04: Typed external payment reference (4 images)
| Index | Blob | Path | Producer found | Conclusion |
|---|---|---|---|---|
| 151 | c88c0a04ee1f | docs/milestones/M2E/screenshots/m2e-cashier-card-payment-1440.png | `tests/e2e/m2e-billing-settlement.spec.ts`, which fills a committed literal (13 chars) and then takes this screenshot | Likely synthetic; OWNER_CONFIRMATION_REQUIRED |
| 165 | b9118f4911a0 | docs/milestones/M2E_CORRECTION/screenshots/m2e-cashier-card-payment-1440.png | Same spec. The spec at the commit that added this screenshot (`691bd8a`) is identical to HEAD. | Likely synthetic; OWNER_CONFIRMATION_REQUIRED |
| 172 | fc57de61d37e | docs/milestones/M2E_CORRECTION/screenshots/m2e-cashier-upi-payment-390.png | Same spec (UPI step, committed literal) | Likely synthetic; OWNER_CONFIRMATION_REQUIRED |
| 183 | 486daaa387f1 | docs/milestones/M2E_FINAL_ACCEPTANCE/screenshots/m2e-card-payment-after-t2-1440.png | **None.** No script in any commit produces this file name. The docs describe it as "after T2, before T3 settlement". | **Provenance missing; recommend withholding** pending human confirmation |

Supporting points:
- The committed literals carry no explicit TEST or DEMO marker. Their being in a test file is the evidence of synthetic origin; they don't look obviously fake.
- Other suites (`m2g-master.spec.ts`, `scenarios.ts`, `m2e.int.test.ts`, `m2f.int.test.ts`) also use committed literals, some with an `M2` marker.
- On-screen values were **not** compared with the literals, because the inspection wasn't repeated and no values are output.
- No external payment lookup was made.

**Specific confirmation requested:** "Were all four payment references typed by automated tests or invented by a team member, and never a real UPI or card transaction reference? Who captured `m2e-card-payment-after-t2-1440.png`, and with what input?"
