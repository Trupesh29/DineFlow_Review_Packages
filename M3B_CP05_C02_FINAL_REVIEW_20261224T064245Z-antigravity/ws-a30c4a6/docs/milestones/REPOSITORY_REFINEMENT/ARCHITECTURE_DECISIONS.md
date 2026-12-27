# Architecture Decisions

- **Modular Monolith Preserved:** Added explicit `DatabaseModule` (`@Global()`), `AuthModule`, `HealthModule`, and `OperationsModule` without microservices.
- **No Speculative Empty Folders:** Only created feature/workspace folders with actual M1B/M1C code (`public-site`, `guest-access`, `auth`, `waiter`, `kitchen`, `cashier`, `owner`).
- **No Premature `restaurant-ui`:** Kept `packages/ui` focused on primitives/feedback; domain UI remains inside app features/workspaces until real cross-app reuse emerges.
- **Canonical Docs:** `docs/blueprint/v0.2/` is authoritative; `docs/design/frontend-handoff/blueprint/` remains a portable reference snapshot.
