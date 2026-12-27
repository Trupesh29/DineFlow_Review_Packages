# R04 proposed corrections and retest matrix — approval required

No proposal below is implemented. Keep the accepted application identity and historical M2 evidence distinct from any later correction commit.

| Priority | Smallest justified correction | Focused retest and acceptance gate |
|---|---|---|
| P1 L01 | Make an active BILL request a mandatory checkout transition before finalization. Enforce at API and UI, including direct API calls. Add an audited recovery design for already-settled T1; do not edit its request directly. Improve close error with exact blocker category/count and route to resolution. | Owned disposable fixture: guest BILL request -> ACKNOWLEDGED -> direct finalize blocked or atomically resolves request per approved policy -> begin-checkout -> FINALIZED -> exact simulated settlement -> request COMPLETED -> close -> CLEANING -> AVAILABLE -> old guest denied. Negative pending order/task/request, stale version, concurrent request/close, duplicate settlement and financial ledger checks. Review existing T1 recovery separately. |
| P1 W01 | Remove four-item truncation gap for Waiter at 768–1023px while retaining all five actions and counts. | 320,390,767,768,769,1023,1024,1440; keyboard/pointer navigation and resize from Requests; active state, count, no overlap. Check Owner/Cashier/Kitchen navigation did not regress. |
| P2 G01 | Delay two-column menu cards or adapt card layout until each card has adequate content width. | Image and no-image cards, longest names, price-required/sold-out states at 320,390,767,768,769,1024,1440; screenshot and DOM geometry prove no overlap, illegible character wrapping or page overflow. |
| P2 G03 | Use a shared modal focus lifecycle for cart and dish sheets, with Escape, initial and return focus, contained Tab, background inertness and scroll lock. | Mobile and desktop keyboard sequence, Shift+Tab, Escape from each control, Edit transition and submission paths; formal screen reader name/role announcement. See W3C APG modal dialog pattern: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/. |
| P2 K01 | Prevent workspace probe until assigned station is known; distinguish loading from denial. | Fresh first-login, slow station response, empty assignment, role switching and no console exception; unauthorized station still 403. |
| P3 M01 | Render Manager-specific probe/copy and capability description without adding permissions. | Manager/Owner identity, document title, nav, admin controls and direct admin denial. |
| P3 STATUS-01 | Share table-status semantic tone mapping. | Owner/Waiter same status yields same label and tone; measured contrast; do not rely on color alone. |
| P3 G02 | Measure rendered hit boxes and spacing, then enlarge only failing controls. | WCAG 2.2 SC 2.5.8 at 390/768 with exception assessment, pointer and keyboard focus evidence. Reference: https://www.w3.org/TR/WCAG22/#target-size-minimum. |

## Separate verification before an R04 decision

- Isolated T2 NO_CHARGE closure, turnover and denied payment; preserve current T2 audit visit.
- Kitchen restricted-role direct read/write/subscription denial, positive own-station and manager all-station controls.
- Bounded disconnect/reconnect, role/session revocation and projection convergence in owned fixture.
- Exact guest verified/post-order, checkout/receipt and owner save responsive paths; deliberate error states.
- Formal screen reader, contrast and target-size review. Physical phone/LAN remains an owner task.
- If initial invalid login recurs, retain sanitized request IDs and response codes; no credential guessing.

## Required authorization and resource controls

Before any fixture or correction run, define the exact disposable DB/container namespace, verify process/database ownership, capture protected-resource baselines and ensure C/D/F free space at least 8/5/10 GiB. Keep original R04 audit visits, protected databases, frozen tags, accepted evidence and 1,118 untracked files untouched. Stop on ownership or resource mismatch. Source changes, tests requiring mutations and T1 recovery require separate owner approval. No full M2 rerun is proposed solely for this read-only diagnosis; choose verification according to the approved correction scope and existing gates.
