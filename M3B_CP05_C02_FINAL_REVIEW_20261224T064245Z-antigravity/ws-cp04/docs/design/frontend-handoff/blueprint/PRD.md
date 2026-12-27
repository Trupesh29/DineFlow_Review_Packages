# DineFlow — Product Requirements Document

Version 0.2 | Draft for review. Read DECISIONS.md for authority. Requirement priorities: P0 first complete workflow; P1 professional operating experience; P2 optional after core. These priority assignments are proposals, not deadline commitments.

## Product purpose

DineFlow coordinates a dine-in visit across guests, waiters, chefs, cashier and management. The central concept is a temporary dining session associated with a persistent physical table. QR and staff orders, requests and charges belong to that visit, not directly to the permanent table. The intended benefits are fewer disconnected handoffs, better status visibility, more reliable billing and faster recognition of operational exceptions. These are hypotheses, not measured improvements.

## Users and jobs

| Role | Primary job | Primary device |
|---|---|---|
| Ordering guest | Browse, order for family, track food, request help, review bill | Phone |
| Waiter | Activate table, confirm orders, enter verbal orders, serve and resolve requests | Phone/tablet |
| Kitchen worker | See station queue, read modifiers, start and mark dishes ready | Tablet/large display |
| Cashier | Review session charges, finalize, record externally verified payment, receipt | Desktop/tablet |
| Manager | Assign staff, resolve exceptions, supervise live operations | Desktop/tablet |
| Owner | Review performance and configure restaurant | Desktop/phone |

No customer registration. Do not force QR ordering on guests who prefer a waiter. One guest and staff may add orders to the same visit. No collaborative cart.

## Primary scenario

1. Waiter selects available Table 05, enters party of five and opens a session with a primary waiter.
2. One guest scans permanent QR; sees menu/table identity. Inactive tables are browse-only. Active visit grants provisional access as proposed in P04.
3. Guest adds dishes, options and notes to cart; submits order with validated quotation. UI shows awaiting confirmation, not preparing.
4. Primary waiter reviews, verifies party/device for full access under P04, accepts or rejects with reason. Only accepted orders create kitchen tasks and charges.
5. Tandoor and beverages receive their respective tasks; kitchen workers start and mark them ready. Waiter serves ready lines and records delivery. Other dishes may still be preparing.
6. Guest requests water. Primary waiter receives it; if overdue and unclaimed, request becomes available for shared assistance. Another waiter claims and completes it without changing table ownership.
7. Family asks verbally for extra naan. Authorized waiter submits POS order into same session, validated and dispatched with no extra confirmation step (P06).
8. Guest requests bill; cashier reviews charges and resolves pending/unserved items. Closing prevents new orders. Cashier finalizes and verifies cash or an external payment before recording full settlement.
9. Receipt becomes available under approved guest-access policy. Party leaves; staff closes session, revokes live access, sets table cleaning then available. Next visit starts clean.
10. Events support restaurant pulse, audit history and aggregate analytics.

## Functional requirements

| ID | Priority | Requirement / acceptance outcome |
|---|---|---|
| G01 | P0 | QR resolves intended table; inactive table permits browsing, not ordering; old credential cannot access another session |
| G02 | P0 | Menu category, search, name, description, price, availability and quantity controls; options validate on server |
| G03 | P0 | Local family cart scoped to current session; server recomputes totals and validates availability; duplicate retry produces one order |
| G04 | P0 | Guest sees pending/accepted/preparing/ready/served status with partial readiness and rejection reason; no misleading countdown |
| G05 | P0 | Additional orders enter same dining session; separate orders are visible, not merged into previously cooking ticket |
| G06 | P1 | Structured water, napkins, assistance and bill requests; duplicate open request prevented per type/session |
| G07 | P0 | Authorized guest sees consolidated bill, payment instructions and settled receipt; cannot record payment |
| G08 | P2 | Optional feedback after settlement, subject to bounded receipt/feedback access |
| T01 | P0 | Staff creates tables and QR identifiers; one active session per table enforced |
| T02 | P0 | Open visit with party size and primary waiter; validate capacity or authorized exception; close only under defined rules |
| T03 | P1 | Live floor distinguishes availability/occupancy/cleaning from separate alerts and order statuses |
| T04 | P1 | Session detail includes orders, tasks, requests, subtotal and meaningful history |
| O01 | P0 | Pending QR orders visible to primary waiter and permitted staff; review items, modifiers, price and request time |
| O02 | P0 | Accept exactly once after availability and quote checks; reject with reason; no unapproved price edits |
| O03 | P0 | Staff POS enters orders for active table; same transactional validation and billing rules as QR |
| O04 | P1 | Authorized cancellation/rejection with reason and audit; unsupported exceptions routed to manager, not silently resolved |
| K01 | P0 | Manager configures active stations and item routing; invalid station blocks acceptance |
| K02 | P0 | Station queue shows table/order/quantity/customization and elapsed time; start/ready actions scoped to assigned station |
| K03 | P0 | Ready line appears in serving queue; waiter marks served; order progress derived from active lines |
| K04 | P1 | Track queue and preparation separately; configurable delay alerts; station workload is task count not true utilization |
| S01 | P0 | Primary waiter assigned to session; guest service and order tasks visible to appropriate staff |
| S02 | P1 | Shared escalation and atomic claim; one task owner at a time; reassignment audited |
| S03 | P1 | Request acknowledgment, completion and cancellation timestamps; customer sees status |
| B01 | P0 | One running consolidated bill from accepted, non-voided lines; price snapshots unchanged by menu edits |
| B02 | P0 | Bill request separate from finalize; closing blocks new charges; authorized unpaid reopen with revision audit |
| B03 | P0 | Full settlement recorded only by cashier/authorized manager after external confirmation; duplicate settlement prevented |
| B04 | P0 | Receipt reflects immutable final amount and payment method; demo receipt is not represented as legal invoice |
| B05 | P1 | Authorized adjustments with reason and audit, after fiscal policy approved; payment report reconciles recorded receipts |
| A01 | P0 | Staff login, role permissions, restaurant profile, menu and station configuration |
| A02 | P0 | Manual dish availability affects guest/POS; accepted historical orders unchanged |
| A03 | P1 | Configure escalation and preparation thresholds; audit administrative changes |
| I01 | P1 | Restaurant Pulse shows actionable open exceptions linked to source entities |
| I02 | P1 | Sales, occupancy, menu, kitchen and service metrics from persistent records; explicit empty states |
| I03 | P2 | Day close and structured daily briefing; feedback summaries; no generated unsupported causal explanations |

## Approved experience direction and release priority

See UX_WORKSPACES.md for all six confirmed directions and SCOPE.md for the proposed implementation scope. Guest menu uses featured dishes sparingly plus compact browse rows. Waiter mobile task-first and wider hybrid floor/detail; kitchen station tickets with independent line states; cashier adaptive queue/inspector/settlement; owner hybrid summary and dedicated Pulse; public landing tells connected journey after core. Approving a creative direction does not approve every feature in an illustrative mock.

| ID | Priority | Requirement |
|---|---|---|
| W01 | P2 | Public landing with actual product captures after core; staff sign-in and QR bypass; no fabricated marketing claims |
| W02 | P2 | Optional isolated Experience Lab, visibly simulated, no production records or mutations |
| A04 | P1 | Simple configured table grid, not advanced floor editor |
| B06 | P2 | Reconciliation workflow only after float, cash movements, fees, external settlement and corrections policies specified |

## Permission baseline (proposed)

| Capability | Guest | Waiter | Kitchen | Cashier | Manager | Owner |
|---|---|---|---|---|---|---|
| Read public menu | Yes | Yes | Yes | Yes | Yes | Yes |
| Submit guest order | Scoped | — | — | — | — | — |
| Activate session / enter POS | No | Assigned/authorized | No | Configurable | Yes | Yes |
| Confirm QR order | No | Assigned/shared authority | No | Configurable | Yes | Yes |
| Start/ready kitchen task | No | No | Assigned station | No | Explicit override only | Explicit override only |
| Claim service / serve | No | Authorized | No | No | Authorized | Authorized |
| Toggle availability | No | No | Authorized | No | Yes | Yes |
| Finalize/settle bill | No | No | No | Yes | Yes | Yes |
| Edit menu/roles/settings | No | No | No | No | Delegated | Yes |
| Business analytics | No | No | Limited station | Financial subset | Delegated | Yes |

Staff access is checked by both role and resource scope. Owner access is not an automatic exemption from state or financial rules. Guest access P04 remains a review gate.

## Exclusions

Payment gateway, split collection, full refunds/reversals, ingredient inventory, recipe costing, multiple restaurants/branches, subscriptions, delivery, takeaway, reservations, payroll, loyalty, native apps, offline mutation/sync, WhatsApp, specialized printer integration (browser print proposed), AI Copilot, ML forecasting/prediction. Equal split calculation, course scheduling, advanced floor editing and public landing and Experience Lab are P2 separately scoped work.

## Acceptance & academic evaluation

Demonstrate one real persisted QR order + waiter addition, two station queues, partial readiness, claimed request, bill and settlement across separate clients. Show retry/concurrency behavior, sold-out rejection, closed-session isolation and reconnect recovery. Record task completion times, error counts, measured update latency and user feedback using a declared test protocol. No claims of novelty or measured operational savings without evidence. Research question candidate: how can session-centric coordination improve the clarity and consistency of dine-in operations? Compare observed task outcomes with a defined baseline; report sample size, environment and limitations.
