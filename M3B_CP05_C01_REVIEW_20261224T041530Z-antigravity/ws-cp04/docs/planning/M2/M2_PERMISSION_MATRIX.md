# DineFlow — M2 Permission & Scope Matrix

---

## 1. Staff Permissions (`PERMISSIONS` in `auth.constants.ts`)

| Permission Key | M1/M2 | Waiter | Kitchen | Cashier | Manager | Owner | Scope Invariant |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- |
| `sessions:open` | M1 | ✓ | — | — | ✓ | ✓ | `restaurantId === actor.restaurantId` |
| `sessions:close` | M2F | ✓ | — | — | ✓ | ✓ | `SETTLED` or `NO_CHARGE` only |
| `sessions:close_unpaid` | M2F | — | — | — | ✓ | ✓ | Manager/Owner only (`G05-REQ-09`) |
| `tables:mark_clean` | M2B | ✓ | — | — | ✓ | ✓ | `restaurantId === actor.restaurantId` |
| `orders:confirm` | M1 | ✓ | — | — | ✓ | ✓ | `restaurantId === actor.restaurantId` |
| `orders:cancel_queued` | M2F | ✓ | — | — | ✓ | ✓ | `QUEUED` & unserved only (`G05-REQ-02`) |
| `exceptions:resolve_prep` | M2F | — | — | — | ✓ | ✓ | `PREPARING`/`READY` cancel (`G05-REQ-02`) |
| `kitchen:read` | M1 | — | ✓ | — | ✓ | ✓ | Assigned stations unless `kitchen:all_stations` |
| `kitchen:operate` | M1 | — | ✓ | — | — | — | Assigned stations only (`M2-REQ-02`) |
| `kitchen:all_stations` | M1 | — | — | — | ✓ | ✓ | All stations in `actor.restaurantId` |
| `billing:read` | M1 | — | — | ✓ | ✓ | ✓ | `restaurantId === actor.restaurantId` |
| `billing:settle` | M1 | — | — | ✓ | ✓ | ✓ | `FINALIZED` / `PAYMENT_UNCERTAIN` only |
| `billing:reopen_checkout` | M2F | — | — | ✓ | ✓ | ✓ | `CLOSING` + `DRAFT` bill only (`G05-REQ-05`) |
| `billing:reopen_finalized` | M2F | — | — | — | ✓ | ✓ | `FINALIZED` unpaid bill (`G05-REQ-05`) |
| `billing:adjust` | M2F | — | — | — | ✓ | ✓ | Manager/Owner charge waivers (`G05-REQ-02/04`) |
| `billing:reverse_settlement` | M2F | — | — | — | ✓ | ✓ | Erroneous settlement reversal (`G05-REQ-07`) |
| `billing:settle_historical` | M2F | — | — | — | ✓ | ✓ | Settle `UNPAID_EXCEPTION` (`G05-REQ-09`) |
| `analytics:read` | M1 | — | — | — | ✓ | ✓ | `restaurantId === actor.restaurantId` |
| `admin:manage` | M1 | — | — | — | — | ✓ | `restaurantId === actor.restaurantId` |

---

## 2. Guest Credential Capabilities (`G03-REQ-03`, `05`, `08`)

| Capability | Public (No Credential) | `PROVISIONAL` | `APPROVED` | `REVOKED` / `EXPIRED` |
| --- | :---: | :---: | :---: | :---: |
| Browse public menu & quote | ✓ | ✓ | ✓ | Public menu only |
| Submit initial order (if no `APPROVED` exists) | ✓ *(creates `PROVISIONAL`)* | ✗ *(max 1 pending)* | N/A | ✗ |
| Request device replacement (if `APPROVED` exists) | ✓ *(creates `PROVISIONAL`)* | ✗ | N/A | ✗ |
| Read own pending submission & verification status | ✗ | ✓ | ✓ | ✗ (`401`) |
| Withdraw own `PENDING` submission | ✗ | ✓ | ✓ | ✗ (`401`) |
| Promote token after staff approval | ✗ | ✓ *(one-time)* | N/A | ✗ (`401`) |
| Submit additional orders (`PENDING` → staff confirm) | ✗ | ✗ (`403`) | ✓ | ✗ (`401`) |
| Read all session orders & prep/serving progress | ✗ | ✗ (`403`) | ✓ | ✗ (`401`) |
| Create/read table service requests (`WATER`, `BILL`, etc.) | ✗ | ✗ (`403`) | ✓ | ✗ (`401`) |
| Read consolidated bill & current receipt | ✗ | ✗ (`403`) | ✓ | ✗ (`401`) |
| Join session-wide Socket.IO room | ✗ | ✗ | ✓ | Disconnected |
| Access any `/staff/*`, `/kitchen/*`, `/billing/*`, `/admin/*` | ✗ | ✗ | ✗ | ✗ |
