# M3A source audit (A01 to A08)

- Source commit: `6f15076bfbf62ee243dd88793ddfbe07f1de7569`, tree `96ea2501bc8a4b93e69c51ba8dcd0a3b806d0310`
- Method: reading source, Git metadata, files and Docker metadata. **No test, build or service start was run.** After owner approval of D-01, databases were fingerprinted in read-only sessions.
- Evidence prefixes: `api:` = apps/api/src/modules/, `gst:` = apps/guest/src/, `ops:` = apps/operations/src/, `mig:` = apps/api/prisma/migrations/, `repo:` = repository root
- Status words: **Implemented** (the code does it), **Partial**, **Missing**, **Unverified** (not established by this audit). None of them is a test result.

> **Update, 2026-12-23:** this audit describes the state before the Ramanam upgrade. The database is now current, and the authoritative baseline has 95 tables. See the [closure record](D17_CLOSURE_RECORD.md).

## Findings by severity

No P0 was found. F-NEW-01 was first rated P2 and is now a provisional P1 by owner direction. Findings marked "by reading" have not been reproduced.

| ID | Severity | Finding | Basis | Fix in |
|---|---|---|---|---|
| R04I-C-02 | P2 | Order display numbers can collide and abort an order | Confirmed in source; the earlier 500 is not proven to be this | M3D |
| F-NEW-01 | **P1, provisional** | A filled POS cart can silently move to another table | By reading | M3B (minimal), M3E (full) |
| F-NEW-02 | P2 | A guest can request device replacement, but no staff screen can complete it | By reading | M3B |
| F-NEW-03 | P2 | A pending guest order can no longer be accepted once its device is released, replaced or expired | By reading | M3B |
| F-NEW-04 | P2 | Two visits ordering the same dishes in opposite order can deadlock | By reading | M3D |
| F-NEW-05 | P2 | Rotating a QR during a visit silently stops that guest from ordering | By reading | M3B |
| F-NEW-06 | P3 | Menu and availability changes send no realtime event | Confirmed in source | M3F |
| F-NEW-07 | P3 | An order expired by a read can be overwritten as accepted in a narrow window | By reading | M3F |
| F-NEW-08 | P3 | Receipt numbers are random with no retry on collision | Confirmed in source; very unlikely | M3F |
| F-NEW-09 | P3 | Kitchen can mark dishes sold out through the API, but has no screen or client method for it | Confirmed in source | M3D, if D-09 is approved |
| F-NEW-10 | P3 | Releasing a device refreshes no staff screen | Confirmed in source | M3C |
| F-NEW-11 | P3 | Two theme tokens are used but never defined | Confirmed in source | M3F |
| R04I-C-01, R04I-C-04, R04F-A13 | P3 | Deferred R04 findings | See [M3A_R04_FINDINGS.md](M3A_R04_FINDINGS.md) | M3E, M3E, M3F |

F-NEW-01 to F-NEW-05 have reproduction designs in [M3A_R04_FINDINGS.md](M3A_R04_FINDINGS.md).

## A01 Baseline and repository integrity

| Check | Result |
|---|---|
| Root, branch, HEAD, tree | As specified: `F:/DineFlow`, `Trupesh2`, HEAD and tree above |
| Tracked or staged changes, operations in progress, stash | None |
| Worktrees | 1 |
| Refs | 26, including all 11 annotated tags |
| `r04-verified` | Tag object `87a41dc8…` points to `469ebadd…`, tree `284ee972…` |
| Ancestry | `469ebadd` and `5921e517` are ancestors of HEAD; the difference is README and `docs/milestones/R04` only |
| main | Local `2e109dcf…`; the last fetched remote value is `4847e4e1…`. The network was not contacted |
| Upstreams | `Trupesh` tracks `origin/Trupesh`; `Trupesh2` has none |
| Untracked files | 1118; the path-list hash equals the M3-PRE value `6944461c…` |
| Untracked contents | All 1118 hashed. Against the R04 final manifest: 0 changed, 0 added; 2 files left the untracked set because they were committed as R04 documents |
| 120 historical files | 120 checked against the R04 manifest, 0 mismatches |
| M3-PRE package | 5 of 5 indexed hashes match |
| R04 packages | Final acceptance 31 of 31 hashes match; handoff backups 4 of 4 match |
| Database fingerprints (89 tables, 4 catalogs) | Taken 2026-12-23T10:01Z in forced read-only sessions. **No difference from R04** (08:31Z). The 12 historical verification databases also match. Evidence: `evidence/databases.json` |

**Correction to M3-PRE's stated scope:** M3-PRE hashed path names, not contents. This audit adds the contents. The comparison above covers R04 final acceptance (08:31Z today) to now. It says nothing about earlier times.

**Seed data, counted from the files:** 8 tables, 2 areas, 16 categories, 106 menu entries (104 fixed price, 2 price required), 4 stations (Dosa; Idli & Steaming; Main Kitchen; Beverages), 5 staff roles plus Guest. There are also 9 modifier groups with 25 options and 0 variants, so modifiers already exist in the Ramanam data. All 106 entries have dietary tags and none has allergen data. The protected Ramanam database holds the same numbers of tables, areas, categories, entries, stations and staff users. Its contents were not compared with the seed files field by field.

## A02 Architecture

```mermaid
flowchart LR
  G[Guest app] -->|REST, guest cookie| A[NestJS API]
  O[Operations app] -->|REST, staff cookie| A
  A --> D[(PostgreSQL 17)]
  A -->|same transaction| X[outbox_events]
  X --> P[Dispatcher, 250 ms poll] --> S[Socket.IO, one process]
  S -.->|invalidation only| G
  S -.->|invalidation only| O
```

- The API is a modular monolith. Domains sit in `apps/api/src/modules/`. Shared packages are contracts (Zod and DTOs), api-client, ui and design-tokens.
- Events only tell clients to refetch; REST is authoritative. Delivery is at least once and may reorder on retry.
- Rate limits and socket fences live in process memory. This suits one API process, which is the approved shape.
- Guest state uses zustand; operations uses React Query and component state only.

| Lifecycle | States and owner |
|---|---|
| Table | AVAILABLE → occupied → CLEANING → AVAILABLE; or DISABLED |
| Visit | OPEN → CLOSING → CLOSED, one active visit per table (partial unique index, `mig:20261213140000_m2b_sessions_guest_credentials_bill/migration.sql:260`) |
| Order decision | PENDING → ACCEPTED, REJECTED, WITHDRAWN or EXPIRED |
| Kitchen task | QUEUED → PREPARING → READY → served; or CANCELLED |
| Bill | DRAFT → FINALIZED → SETTLED, plus uncertain, reversed and unpaid states |
| Guest credential | PROVISIONAL → APPROVED → EXPIRED or REVOKED |

## A03 QR and public access

| Topic | Status | Evidence |
|---|---|---|
| Opaque identifier (`tbl_` + 96 random bits), unique | Implemented | `api:restaurant/restaurant.service.ts:36-38` |
| Same QR for every visit | Implemented | The identifier belongs to the table, not the visit |
| Generated for a new table | Implemented | `api:restaurant/restaurant.service.ts:301` |
| Owner-only administration | Implemented | `ADMIN_MANAGE` is held by OWNER only, `repo:apps/api/src/modules/auth/auth.constants.ts:64-83` |
| Copyable correct URL | **Missing** | The panel shows the operations site address, not the guest address: `ops:features/owner-config/TablesAndAreasPanel.tsx:248` |
| Guest base URL setting | **Missing** | `repo:apps/api/src/config/env.ts:40-73` |
| QR image, PNG, SVG, print | **Missing** | No QR library in any manifest or the lockfile |
| Invalid or disabled table blocked | Implemented | `api:sessions/sessions.service.ts:488-492` |
| Browse-only when no OPEN visit | Implemented | `gst:features/guest-access/pages/GuestTablePage.tsx:363-367` |
| Safe rotation | **Partial** | Version check and audit only: `api:restaurant/restaurant.service.ts:488-544` |

**F-NEW-05.** Rotation does not check for an active visit. Guest submission compares the table's current QR with the one the browser sent (`api:orders/orders.service.ts:300`, `api:orders/orders.service.ts:503`), so after a rotation the seated guest gets `STALE_VISIT_CONTEXT`.

**Public response.** `api:sessions/sessions.service.ts:500-516` returns table and restaurant names, table state, an opaque visit id, tax policy and `requiresReplacement`. The visit id is needed to detect stale tabs. `requiresReplacement` tells any QR holder that another device is ordering. It exposes no order, bill or credential.

**Phones need HTTPS.** Ordering uses `crypto.randomUUID` and Web Locks, which browsers offer only in a secure context. A plain `http://` address on the restaurant network would show the menu but fail to order.

## A04 Guest credentials

Today's flow: bootstrap cookie (30 min) → first order creates a PROVISIONAL credential (15 min) → staff verify → 5-minute promotion window → APPROVED (8 h). Constants: `api:sessions/sessions.service.ts:43-48`.

| Topic | Finding | Evidence |
|---|---|---|
| Cookies | Session token HttpOnly, CSRF token readable, SameSite=Lax, `Secure` in production | `api:sessions/sessions.controller.ts:216-229` |
| Storage | Only SHA-256 hashes are stored | `api:sessions/sessions.service.ts:643-651` |
| Uniqueness | `one_approved_credential_per_session` on status APPROVED | `mig:20261213140000_m2b_sessions_guest_credentials_bill/migration.sql:268-270` |
| Expiry | The guard changes an expired row to EXPIRED, which **frees the unique slot** | `repo:apps/api/src/modules/auth/guards/auth.guards.ts:257-265` |
| Release | Works for any non-revoked credential, revokes the bootstrap, audits, enqueues, then cuts sockets | `api:sessions/sessions.service.ts:1240-1303` |
| Closure | Revokes all live credentials and their bootstraps | `api:sessions/sessions.service.ts:1475-1499` |
| Sockets | APPROVED joins the visit room; PROVISIONAL joins only its own room | `repo:apps/api/src/realtime/realtime.gateway.ts:491-506` |

**F-NEW-02.** The guest page asks for a replacement and shows a code for the waiter (`gst:features/guest-access/pages/GuestTablePage.tsx:465-485`). The only staff call to `replaceGuestCredential` starts from an **order card** (`ops:features/waiter-orders/WaiterOrderInboxPanel.tsx:102-120`). A replacement request creates no order, so it never appears there. No screen calls `revokeGuestCredential` at all; only the client method exists (`repo:packages/api-client/src/client/api-client.ts:412`).

**Design conclusion.** Direct claim can reuse the existing table, index, cookies, guard and closure code with **no schema change**. The full transaction and every transition are in [M3A_SECURITY_AND_CONCURRENCY.md](M3A_SECURITY_AND_CONCURRENCY.md).

## A05 Guest flow

| Area | Status | Keep or change |
|---|---|---|
| Menu, search, categories, details, sold-out marks | Implemented | Keep |
| Cart by QR and visit, note-aware lines, quantity cap 20 | Implemented, `gst:features/cart/cartStore.ts:35-44` | Keep; stored line keys must stay readable |
| Price review before sending | Implemented | Keep |
| Immutable attempt, Web Lock, reconcile, no automatic resend | Implemented, `gst:features/cart/orderSubmission.ts`, `gst:features/cart/submission.ts` | Keep. The first-order path stays for attempts already in flight |
| Private data wiped on 401, revocation and visit change | Implemented, `gst:lib/guestPrivacy.ts` | Keep; call it on claim conflict too |
| Start Ordering | **Missing** | Add |
| Waiting for a visit to open or a device to be released | **Partial**: polling runs only for provisional or pending states (`gst:features/guest-access/pages/GuestTablePage.tsx:275-290`) | Add slow visible-tab polling of the public table |
| Item progress, requests, bill, receipt | Implemented | Keep |
| Guest sees own note after sending | **Missing** in `gst:features/orders/GuestOrdersView.tsx` | Add |

**After a claim, every order uses `POST /guest/orders`.** The first-order route would only serve retries and reconciliation of attempts made before the upgrade.

## A06 Staff POS

| Topic | Finding | Evidence |
|---|---|---|
| Authorization | `ORDERS_CONFIRM`: waiter, manager, owner | `repo:apps/api/src/modules/auth/auth.constants.ts:31-84` |
| Approval | The order is created ACCEPTED in one transaction, so there is no redundant approval | `api:orders/order-acceptance.service.ts:245-367` |
| Allowed states | OPEN only | `api:orders/order-acceptance.service.ts:273-277` |
| Financial path | Same bill code as guest orders | `api:orders/order-acceptance.service.ts:369-470` |
| Cart | One `useState`, not tied to a visit, lost when the tab closes | `ops:features/waiter-pos/WaiterPosPanel.tsx:59` |
| Lost-response record | Stored per visit and staff member | `ops:features/waiter-pos/posSubmission.ts` |

**F-NEW-01.** The target is "the selected visit, otherwise the first open table" (`ops:features/waiter-pos/WaiterPosPanel.tsx:84-86`). If the cashier begins checkout on the selected table, the next floor refresh moves the filled cart to another table. The table name changes, but nothing stops Confirm. The same happens when no table was picked and a table that sorts earlier opens.

**Visit-scoped model:** carts keyed by visit id, with lines, review flag and message in each. Every request captures the visit id when sent, and its callbacks write only to that visit's cart. When a visit leaves OPEN its cart is locked with a reason, never moved. Details: [M3A_ARCHITECTURE_DELTA.md](M3A_ARCHITECTURE_DELTA.md).

## A07 Preparation notes

| Topic | Finding |
|---|---|
| Contract | Optional, trimmed, up to 240 characters, shared by guest and POS: `repo:packages/contracts/src/orders/index.ts:26` |
| Storage | `order_items.instructions`, nullable text, snapshotted on the line; blank becomes null (`api:menu/menu-quotation.service.ts:312`) |
| Price | No effect; bill descriptions leave notes out (`api:orders/order-acceptance.service.ts:21-30`) |
| Stations | Included in the station-scoped task (`api:kitchen/kitchen.service.ts:166`) |
| Rendering | React text on every surface read; no raw HTML injection found |
| Gaps | No control-character handling, no POS input, not shown back to the guest |

**Proposal**
- Keep the 240 limit. Lowering it would invalidate stored carts.
- Normalize to NFC, turn line breaks and tabs into spaces, collapse spaces, and remove control characters and bidirectional overrides. Keep the zero-width joiners that Indian scripts need.
- **Normalize the snapshot, not the request schema.** The idempotency hash covers the parsed request, so changing the schema could turn a retry that spans the upgrade into `IDEMPOTENCY_CONFLICT`.
- Historical nulls and old notes stay as they are. No schema change.

## A08 Transactions, outbox and realtime

- Isolation is READ COMMITTED. A per-key advisory lock comes first (`repo:apps/api/src/common/idempotency/find-idempotency-record.ts:15-26`), then rows: table → visit → order, task, credential or request → menu items (by id) → bill.
- The visit row lock serializes orders, checkout, settlement, release and closure of one visit.
- Reconciliation takes only the advisory lock. That is enough: it either finds the committed record or voids the key.
- The outbox row is written in the business transaction. Dispatch uses `SKIP LOCKED` with leases and retries.

**F-NEW-04.** Submitting inserts order lines in cart order. Each insert takes a share lock on its menu item through the foreign key `mig:20261213190000_m2c_ordering_engine/migration.sql:197`. Confirming takes `FOR UPDATE` on the same rows in id order (`api:menu/menu-quotation.service.ts:101-111`). `FOR UPDATE` conflicts with that share lock, so two visits can each hold what the other needs. PostgreSQL would abort one, and the code has no retry. Nothing partial would be saved, but the user would see an error.

**F-NEW-07.** Guest reads expire old orders without the visit lock (`api:orders/orders.service.ts:717-720`). Acceptance then updates by id alone (`api:orders/order-acceptance.service.ts:209-217`). In the last moments before expiry an order can be marked expired and then accepted.

Both commit orders for every race are tabulated in [M3A_SECURITY_AND_CONCURRENCY.md](M3A_SECURITY_AND_CONCURRENCY.md).

## Not established by this audit

- Any runtime behaviour. No test, browser or service was run.
- Whether each live schema equals the migration files in every detail. Applied migrations were compared by checksum for the Ramanam database only.
- Full reading of finalization, reversal and correction code, and the later parts of the kitchen and cashier screens. Settlement up to its outcome branches, the finalization blockers, begin-checkout and closure were read.
- The visual design handoff was searched for colour and role text, not read in full.
