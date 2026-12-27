# Risk and scope

## What CP07 changed: six files, two of them product code
| File | State before CP07 | Change |
|---|---|---|
| `sessions/sessions.service.ts` | changed by CP06 | one value: a release event stores `released`, not the typed text |
| `realtime/realtime.gateway.ts` | untouched by CP06 | one rule: `guest.revoked` goes to waiter, cashier, manager and owner of that restaurant |
| `apps/api/package.json` | changed by CP06 | the new test file in the test list |
| `scripts/verification/m3/m3b-registry.mjs` | changed by CP06 | the gate counts the new tests |
| `realtime/tests/guest-revoked-sync.int.test.ts` | new | 16 checks |
| `tests/e2e/m3c/staff-sync.spec.ts` | new | 3 browser scenarios |

The other 22 CP06 files are byte-identical to the accepted candidate. No client code changed: staff screens already refresh on any `guest.` event, they were just never sent one.

## Where the event is made, read and kept
| | Place |
|---|---|
| Made on release | `sessions.service.ts:1105`, transaction with credential, audit entry and event |
| Made on closing a visit | `sessions.service.ts:1443`, reason `SESSION_CLOSED_…`, already classified, unchanged |
| Read | only `realtime.gateway.ts`, `dispatchOutboxEvent`: eight named fields, never the stored payload |
| Typed text kept | `guest_credentials.revoke_reason` (no API returns it) and `audit_logs.details` (owner and manager, `GET /admin/config`) |
| The phone's own notice | `realtime-revocation.service.ts:311`, one word, unchanged |

A third maker, reason `replaced`, left with the dead code CP06 removed.

## Risks
| Risk | How it was held |
|---|---|
| Text leaks into an event, answer, log or socket | a unique marker searched in every table, five answers, the log and every frame |
| "Nobody received it" because nobody listened | every excluded socket receives an event of its own right afterwards |
| Live updates swap the phone in an open release form | browser scenario; a variant that follows live updates is noticed |
| An old connection slips into the next visit | stopped half way in, at two points, 10 rounds each per run |

## Reuse
Nothing was reused as proof. Regression, money and browser lanes were run again on this candidate.
