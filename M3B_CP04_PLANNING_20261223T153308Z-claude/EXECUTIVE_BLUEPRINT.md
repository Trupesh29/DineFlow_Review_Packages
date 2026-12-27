# M3B CP04: staff release and pending-order safety

**Status: CP04 BLUEPRINT READY — OWNER SCOPE APPROVAL REQUIRED**

Planning only. No code, test, database, container or Git change was made. CP04 stays internal and non-deployable.

## The problem

1. Staff cannot release a guest's phone from any screen, although the server can do it.
2. When a phone's 8 hours run out, the floor says "Not yet verified". Staff cannot see that it is blocking the table.
3. If a phone is released or expires while its order waits, staff cannot accept that order (F-NEW-03).
4. In a narrow moment an order that has just expired can still be accepted, cooked and charged (F-NEW-07). The reverse also exists: an accepted order can be announced as expired.

## The proposal

- A small **Release phone** form on the waiter's floor screen, with a reason and the list of waiting orders.
- Waiting orders stay valid until their own 15-minute limit. Staff accept or reject them as usual. The old phone never gets access back.
- Every waiting order ends in exactly one state. A refused action leaves no kitchen task, charge, audit entry or event.

No database change, no new dependency, no redesign.

## Already decided; I am not asking again

Release keeps all records (D-02). An expired phone must be released by staff (D-03). Waiting orders stay decidable, access never returns, 15 minutes unchanged (D-04). Waiter, Manager and Owner may release, with a reason (G06). Any phone may then claim, including the old one (G06).

## Decisions needed from you

| ID | Question | Recommended | Alternative and its cost |
|---|---|---|---|
| **D-A** | May staff release a phone **during checkout**? | **Yes, with a warning** that no phone can sign in again for this visit | Block it: guests keep the bill on screen, but a lost or wrong phone cannot be cut off until closing |
| **D-B** | Which waiting orders survive release? | **Any phone that was ever approved**, by claim or by a waiter | Only phones approved before the order was sent. It is the literal M3A wording, but a phone the waiter verified afterwards would strand its order |
| **D-C** | When does the 15-minute limit count? | **When the acceptance is saved.** Nothing is accepted late, even by a second | When staff press the button: kinder in a slow moment, but an order may be saved after its limit |
| **D-D** | How are waiting orders handled at release? | **Listed; staff decide each one in Orders** | A "reject all" choice in the form: faster for a suspicious phone, but one press can discard real orders |
| **D-E** | Give **reject and withdraw** the same protection as accept? | **Yes.** Same weakness, no money involved, small change. A late reject would then say "expired" | Leave for M3F, where the full race suite is planned |
| **D-F** | Stop sending the staff's typed reason to the guest's browser? | **Yes.** Staff may write something private | Leave it: the page does not show it, but a curious guest could read it |
| **D-G** | Where to fix the claim-limit finding CP03-F-02? | **In CP04**: release is what creates such phones | CP05. It must be closed before the M3B freeze in any case |
| **D-H** | May a new phone withdraw the old phone's waiting order? | **Keep as it is**: same table, same visit | Only the sender may withdraw: safer against mix-ups, but then only staff can cancel after a phone change |

Approving "all recommended" is enough to freeze the scope.

## Risks

| Risk | Likelihood | Effect | Answer |
|---|---|---|---|
| A new lock causes waiting or deadlock | Low | High | Approved lock order; both commit orders tested with real connections |
| Staff release the wrong phone | Medium | Medium | The form releases only the phone it showed; the guest can claim again |
| A stranger with a copied code claims again after release | Medium | Medium | Accepted risk (R-01). Staff confirm every order; POS keeps working |
| Other staff screens show old phone state for a while | High | Low | Known; live update is M3C. Refresh works |
| Release during checkout surprises guests | Medium | Low | Warning (D-A) |
| Orders accepted from a phone staff do not trust | Low | Medium | Listed at release; never accepted automatically |
| CP04 taken for a release | Low | High | The old first-order route blocks release until CP05 |

## Order of work and time

1. Reproduce both findings, failing, on the current commit.
2. Order guard and sweep. 3. Acceptance after release. 4. Floor state and release form. 5. Full verification. 6. Package and stop.

| Part | Estimate | Basis |
|---|---|---|
| Implementation, tests and package by me | 1 to 1.5 hours | CP03 took about 1 h 40 min and was larger |
| Independent Antigravity review | 15 to 30 minutes | CP03's package-to-package time was about 15 minutes |
| Your decisions and commit authorization | Yours to set | |

This assumes the recommended scope and a machine that is not overloaded; load slowed CP03.

## Other documents

Requirements: `REQUIREMENTS_TRACEABILITY.md`. Today's code: `CURRENT_ARCHITECTURE.md`. Design: `PROPOSED_CP04_DESIGN.md`. Scope to approve: `SCOPE_FREEZE_PROPOSAL.md`. Tests: `VERIFICATION_STRATEGY.md`. Open items: `FINDINGS_AND_DEFERRED_GATES.md`. Baseline: `RESOURCE_AND_PROVENANCE.md`.
