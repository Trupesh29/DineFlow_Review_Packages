# M2B — Database & Session Verification

**Migration:** `20261213140000_m2b_sessions_guest_credentials_bill` (additive; M1 & M2A migrations untouched).

## Partial Unique Indexes & Constraints Verified
1. `one_active_visit_per_table` (`dining_sessions(table_id) WHERE status IN ('OPEN', 'CLOSING')`): Concurrent `POST /staff/sessions` race yields exactly `1 × 201` and `1 × 409 TABLE_ALREADY_OCCUPIED`.
2. `one_primary_waiter_per_visit` (`waiter_assignments(session_id) WHERE ended_at IS NULL`).
3. `one_approved_credential_per_session` (`guest_credentials(session_id) WHERE status = 'APPROVED'`).
4. `one_pending_promotion_per_session` (`guest_credentials(session_id) WHERE status = 'PROVISIONAL' AND promotion_authorized_at IS NOT NULL AND promotion_consumed_at IS NULL`).
5. `CHECK (guest_count > 0)` and nonnegative `bills` monetary columns.
6. `RestaurantService.updateTable` guards active sessions (`409 SESSION_ACTIVE` on disable, move, or shrinking capacity below `guestCount`).
