# Guest Workflow, Notes & Kitchen Station Availability Review

- **Guest & notes (`CP10`, `FRESH_INDEPENDENT`):**
  - `note.unit.test.ts`: `20/20 PASS` (C0/C1, NUL, bidi overrides/isolates, whitespace collapse, Indic joiners preserved, 240-char cap).
  - `guest-notes.int.test.ts`: `9/9 PASS` (guest & POS paths, staff notes withheld from guest, safe text rendering, no price effect).
  - Guest unit tests: `100/100 PASS` (including `GuestNotes.test.tsx` allergy notice & `GuestMenuLive.test.tsx`).
  - Real-browser E2E: `@notes`, `@states`, `@menu` all `PASS`.
  - Negative mutant `raw-note-no-strip`: `NOTICED` (`exit 1`).
- **Kitchen availability (`CP11`, `FRESH_INDEPENDENT`):**
  - `kitchen-availability.int.test.ts`: `10/10 PASS` (server-side station scope, other station/role/guest denied, atomic audit + outbox `menu.item.availability_updated`, realtime broadcast to station + waiter/manager/owner + open guest visits).
  - Operations unit tests: `72/72 PASS` (including `StationDishesPanel.test.tsx` `8/8`).
  - Real-browser E2E: `@soldout` `PASS`.
- **Guest polling note:** Unclaimed guest pages poll menu once/minute; load impact carried forward to **M3G** as documented.
