# Frontend and design-system audit

The Guest and Operations applications build independently. Operations auth lives under `features/auth`, with role shells under `workspaces/`. The login uses `--df-*` tokens and puts the form first at mobile widths (`order-1`, preview `order-2`), correcting the reported earlier ordering. The preview explicitly labels itself illustrative. Backend role checks remain authoritative; frontend role gates improve navigation only.

Reference manifest and requested boards exist in `docs/design/frontend-handoff/`. Full M2–M8 restaurant screens are correctly absent at M1. Independent pixel comparison, keyboard/focus testing, contrast, and viewport captures at 320/390/768/1024/1440/1920 were **NOT RUN** because no live app/proxy was accessible. Existing M1D screenshots are historical evidence, not independent captures. Frontend status: structurally ready, visual verification pending.
