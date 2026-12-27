# DineFlow — M2 Scope & Requirements Traceability

**Authorities:** [G03](../../decisions/G03_GUEST_ACCESS.md) · [G04](../../decisions/G04_FINANCIAL_POLICY.md) · [G05](../../decisions/G05_EXCEPTION_POLICY.md) · [Blueprint v0.2](../../blueprint/v0.2/README.md)

---

## 1. Approved M2 Scope Boundaries

### Included in M2
- Physical restaurant tables & dining areas with permanent opaque table QR identifiers.
- Staff-activated temporary dining sessions (one active visit per table).
- One `APPROVED` guest ordering browser per visit (with bounded `PROVISIONAL` entry and staff-verified replacement).
- Public menu browsing, variations, add-ons, quotation validation, and guest order submission.
- Staff-assisted POS ordering (same-transaction acceptance for permitted active visits).
- Staff physical verification + confirmation before guest orders reach kitchen stations.
- Station-based kitchen preparation (`QUEUED` → `PREPARING` → `READY`) and blocked-item reporting.
- Explicit waiter serving confirmation (`SERVED`, distinct from `READY`).
- Basic session-scoped table service requests (`WATER`, `NAPKINS`, `ASSISTANCE`, `BILL`).
- Consolidated session billing (INR integer paise, 5% demo tax: 250 bps CGST + 250 bps SGST).
- Verified manual payment (`CASH`, `UPI_EXTERNAL`, `CARD_EXTERNAL`) and immutable demonstration receipts.
- Controlled G05 exceptions (pre-prep waiter cancellation, post-start manager cancellation/waivers, checkout reopen, unpaid bill revision, payment uncertainty, settlement reversal, no-charge & unpaid departure).
- Persistent operational & financial history, transactional outbox, and Socket.IO invalidation.

### Excluded from M2
- Delivery and takeaway platforms; restaurant reservations; multi-restaurant SaaS administration.
- Guest accounts, registration, OTP, mandatory pairing PIN, or shared multi-user carts.
- Payment gateway integration, split bills, split payment methods, partial payments, general promo discounts, tips, service charges, commercial accounting.
- Ingredient inventory and recipe deduction; ML/LLM forecasting; advanced Restaurant Pulse analytics; complete public marketing website.

---

## 2. Cross-Domain M2 Operating Defaults (`M2-REQ-*`)

| ID | Requirement | Source / Policy |
| --- | --- | --- |
| **M2-REQ-01** | **Staff POS Direct Acceptance:** Authorized waiters may enter orders directly for permitted active visits; valid POS orders accept atomically in the same transaction, recording staff source, actor, and accepted price snapshots without requiring a guest credential. Must still validate availability, price, session state (`OPEN`), and scope. | Operating Default §8 (confirms `P06`) |
| **M2-REQ-02** | **Station-Based Fulfillment:** Each accepted `OrderItem` creates exactly one `KitchenTask` for its assigned `KitchenStation`. All units in a line are prepared and served together; different lines progress independently. Kitchen staff see only their permitted stations and restaurant scope. | Operating Default §8 (`P07`) |
| **M2-REQ-03** | **Serving Distinct from Ready:** `READY` means kitchen finished preparation; authorized waiters confirm actual delivery to the table (`SERVED`). | Operating Default §8 |
| **M2-REQ-04** | **Hybrid Waiter Coordination:** One primary waiter per `DiningSession`, with authorized staff assistance where permitted; every action records the responsible staff actor (`actorId`) and preserves restaurant scope. | Operating Default §8 (`D06`) |
| **M2-REQ-05** | **Service Requests:** Support `WATER`, `NAPKINS`, `ASSISTANCE` (Call Waiter), and `BILL`. `BILL` invokes the controlled G04 checkout workflow. Requests transition `OPEN` → `ACKNOWLEDGED` → `COMPLETED` or `DISMISSED` (with reason). Never treated as orders or financial charges. | Operating Default §8 |
| **M2-REQ-06** | **F-03 Station Assignment Integrity:** Enforce same-restaurant validation in both application transactions and composite database foreign keys (`kitchen_staff_assignments`) before exposing any station-assignment write endpoints in M2A. | M1 Freeze `F-03` |
| **M2-REQ-07** | **Modular Monolith & Outbox:** Preserve NestJS modular monolith (`apps/api/src/modules/*`), PostgreSQL + Prisma 7, and Socket.IO invalidations backed by a durable transactional outbox. No Redis, Kafka, or microservices. | Blueprint & Architecture §10 |

---

## 3. End-to-End Traceability Matrix

| Policy / Req | API Endpoints | State Machine | Frontend Boards | Acceptance Tests |
| --- | --- | --- | --- | --- |
| `G03-REQ-01..03` | `GET /guest/tables/:qrId`, `GET /guest/menu`, `POST /admin/tables` | Table, DiningSession | `A01`, `A02`, `E13` | `AT-01`, `AT-03` |
| `G03-REQ-04..15` | `POST /guest/sessions/bootstrap`, `POST /guest/orders`, `POST /staff/sessions/:id/approve-guest`, `POST /guest/session/promote` | GuestCredential, OrderSubmission | `A02`, `A04`, `A05`, `B05` | `AT-03`, `AT-04`, `AT-13`, `AT-14` |
| `G04-REQ-01..07` | `POST /guest/orders/quote`, `POST /staff/orders/:id/accept`, `POST /staff/sessions/:id/pos-orders`, `GET /billing/bills/:id` | Bill & Revision | `A04`, `A07`, `B06`, `D01` | `AT-01`, `AT-02`, `AT-05`, Unit Tax |
| `G04-REQ-08..13` | `POST /billing/sessions/:id/begin-checkout`, `POST /billing/bills/:id/finalize`, `POST /billing/bills/:id/settle`, `GET /billing/receipts/:id` | DiningSession, Bill, Payment | `A07`, `A08`, `D01`–`D04`, `D07` | `AT-01`, `AT-08`, `AT-09` |
| `G05-REQ-01..04` | `POST /staff/order-items/:id/cancel`, `POST /kitchen/tasks/:id/block`, `POST /billing/bills/:id/adjustments` | KitchenTask, Bill | `C05`, `D03`, `E12` | `AT-06`, `AT-07` |
| `G05-REQ-05..11` | `POST /billing/bills/:id/reopen`, `POST /billing/bills/:id/reverse-settlement`, `POST /staff/sessions/:id/close`, `POST /staff/tables/:id/mark-clean` | DiningSession, Table, Bill | `B09`, `B11`, `D03` | `AT-08`–`AT-12` |
| `M2-REQ-01..07` | `POST /kitchen/tasks/:id/*`, `POST /service/ready-items/:id/serve`, `POST /guest/service-requests`, `POST /service/requests/:id/*` | KitchenTask, Serving, ServiceRequest | `B06`–`B08`, `C01`, `C02`, `A06` | `AT-01`, `AT-02`, `AT-13` |
