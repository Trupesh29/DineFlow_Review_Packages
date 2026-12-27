# 08 — Connected Authorization Verification (A10)

- **Integration (`m2f.int.test.ts`):** Connected `APPROVED` guest Socket.IO receives `guest.revoked` upon session closure, old guest session routes (`/guest/bill`, `/guest/orders`) return `401`/`403` both before and after Family B activates a new session on `T1`, and Cashier historical settlement returns `403 FORBIDDEN`.
- **M1A & M2D Realtime:** `pnpm verify:m1` (`20261216T122857Z-bf9e5220`) and `pnpm verify:m2d:ramanam` (`20261216T115659Z-eea10876`) verify connected Socket.IO invalidation, reload, and restart persistence.
