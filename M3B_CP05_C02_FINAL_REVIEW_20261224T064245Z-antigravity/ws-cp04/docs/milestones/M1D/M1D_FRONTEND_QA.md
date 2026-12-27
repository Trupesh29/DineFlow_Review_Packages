# M1D Frontend & Responsive QA Report

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. M1D UI Improvement

- **`apps/operations/src/features/auth/pages/LoginPage.tsx`:** Updated grid panel ordering so on mobile viewports (`< md`), the Staff Access sign-in card renders first (`order-1 md:order-2`) above the illustrative product preview card (`order-2 md:order-1`). Desktop (`>= 768px`) preserves the approved `G00-login` split-panel layout (illustrative preview left, sign-in form right).

## 2. Responsive Viewport Verification (`tests/e2e/responsive-m1d.spec.ts`)

Tested against production builds served through `nginx:alpine` at `http://127.0.0.1:8080`:

| Viewport | `scrollWidth <= innerWidth` | Form Above Fold (Mobile) | Screenshot | Status |
| --- | --- | --- | --- | --- |
| `320 x 568` | PASS | PASS | `docs/milestones/M1D/screenshots/m1d-login-320.png` | PASS |
| `390 x 844` | PASS | PASS | `docs/milestones/M1D/screenshots/m1d-login-390.png` | PASS |
| `768 x 1024` | PASS | N/A (split-panel) | — | PASS |
| `1024 x 768` | PASS | N/A (split-panel) | — | PASS |
| `1440 x 900` | PASS | N/A (split-panel) | `docs/milestones/M1D/screenshots/m1d-login-1440.png` | PASS |
| `1920 x 1080` | PASS | N/A (split-panel) | — | PASS |

## 3. Accessibility & Interactive States

- **Password visibility toggle:** Verified accessible button (`Show password` / `Hide password`) toggles input `type` between `password` and `text`.
- **Expired session state:** `/ops/login?reason=expired` displays `Your session has expired. Please sign in again.` warning banner.
- **Network failure state:** Aborted `/api/v1/auth/login` displays accessible `role="alert"` error banner.
- **Role workspace shells (`auth-m1c.spec.ts`):** Verified Waiter, Cashier, Kitchen (`Tandoor` station), Owner login, reload persistence, cross-role `/ops/forbidden`, logout, identity switching without stale user data, and Guest route isolation (`/guest/table/demo-table-05`).
