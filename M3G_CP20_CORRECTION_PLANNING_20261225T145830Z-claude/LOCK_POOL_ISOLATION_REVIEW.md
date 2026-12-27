# C. One locked visit disturbs the staff (M3G-N-15, MG-35)

## What happens

- MG-35 asks for "Known answers, nothing half written, normal again within 10 s". The W8 row says that the answers of the others are only described, and does not forbid a 500.
- **Known answers: not met.** The answer is a general 500, `INTERNAL_ERROR`. `API_CONTRACTS.md:10` has 503 for "temporarily unavailable".
- Nothing half written: met. Normal again after 0.8 to 1.0 s: met.

| W8 | Each of the 5 rounds |
|---|---|
| Requests on the locked visit | 12: ten succeeded after the lock ended, two got a 500 |
| Connections in the pool | 10, all in use, none idle |
| Answers of 500 | 8, 17, 11, 14, 14; all to waiters and manager |
| Phones of other visits | 50 of 50 reads succeeded |

**Cause (SOURCE_CONFIRMED, and it fits the numbers):** every change to a visit opens a transaction and waits for the visit's lock while it holds a connection (`orders.service.ts:245-249`, one of 34 such places). There is no limit on lock waiting. A transaction may last 15 s, but a request waits only 3 s for a connection (`prisma.service.ts:16-23`). Ten waiting writes use up the pool; everybody else fails after 3 s. The ten successes in every round match the pool size.

**Correcting A and B cannot cure this.** They reduce the reads. The pool is full of writes.

## How likely, how bad

| | |
|---|---|
| Normal service | Not seen. Longest wait for a connection 58 ms in W1; at most one lock wait |
| Burst W2 | Longest wait 0.6 s; no error |
| Needed | About ten changes to one visit, held up for 3 s or more |
| Harm | Waiters and managers get errors in the whole restaurant. No wrong money |
| **On purpose (INFERRED, not tested)** | Guest orders have no limit on requests at a time (`orders.service.ts:222-290`). The limit of waiting orders is checked only after the lock. One admitted phone that sends many orders at once might fill the pool |

**I suggest raising it from P3 to P2** (availability), because of the last row and because the harm crosses visits. No sign of a money or access fault.

## Options

| Option | Cures W8 | Against |
|---|---|---|
| C0. Only repeat W8 after A and B | No, see above | Uses time for a known result |
| **C1. A lock wait limit of 2 s, and a named answer (recommended)** | Yes by design: no write holds a connection for more than 2 s while it waits, and others wait up to 3 s | Changes what the person at the locked visit sees |
| C2. At most a few changes at a time for each visit, before a connection is taken | Yes, and also a flood from one phone | Many places; larger change |
| C3. Separate connections for reads | Reads yes, writes no | Two database clients |
| C4. More connections | Only moves the limit | Needs memory proof |

## C1 in detail

- One setting in the pool: `lock_timeout` 2,000 ms. The driver in use supports it (`pg` 8.23.1, `client.js:561`). It also covers waiting for a request key. The event sender skips locked rows and is not affected.
- PostgreSQL then ends the whole transaction. **Nothing is written, and the same request key stays usable.** No lock, isolation level or key rule changes.
- The filter turns exactly this case into **503 `VISIT_BUSY`**, and "no connection within 3 s" into 503 `SERVICE_BUSY`. Both stay errors in the log and count as errors in tests. Every other unknown fault stays a 500.
- Phone and POS already treat a 5xx as "answer unknown", keep the key and check before sending again (`orderSubmission.ts:26-27`, `WaiterPosPanel.tsx:26`). So a double order is not possible by this path. With 409 the person would see a simpler message, but 409 is a final refusal; 503 is the safer choice.
- **Open question for the first red test:** the exact form in which Prisma reports this error (PostgreSQL code 55P03).
- Risk: race tests that hold a lock on purpose could reach 2 s on a slow computer. They hold it only until all requests are seen waiting.

## Proof

- W8 unchanged, 5 rounds, before and after. Added: payment, finalise and guest orders on the locked visit; phones and staff elsewhere.
- **No failure at all for requests that do not touch the locked visit.** On it, only success or `VISIT_BUSY`.
- After the lock, the same keys again: each order and payment exactly once. Books check.
- One phone, 60 orders at once: measure whether others fail. **If they do, stop and come back to you with C2.**
