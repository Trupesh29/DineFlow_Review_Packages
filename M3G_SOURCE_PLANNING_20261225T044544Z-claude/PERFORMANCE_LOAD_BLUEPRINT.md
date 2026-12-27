# Load and response times

## What is really required

**The M3 registry has no load requirement.** Load came in through freeze notes. `TRD.md` has targets, marked as proposed:

| Id | Target |
|---|---|
| N01 | 100 clients connected at the same time |
| N02 | 95 % of answers under 500 ms in normal use, reads and writes separate |
| N03 | 95 % of changes visible on other screens within 2 s |
| N04 to N06 | No duplicate orders or payments; right again after reconnect; no data of other visits |

The original plan has the 100-client test in M7. The freeze notes ask for it in M3G. **You decide whether N01 to N03 are limits here** (OD-M3G-05). The 576 orders at once in M3D proved numbering, not speed.

## Honest picture of the restaurant

Ramanam has **eight tables**. So at most eight phones can order at once. A real hundred is:

| Clients | Number |
|---|---|
| Ordering phones, connected | 8 |
| Other phones at open tables | 60 |
| Phones waiting for a table | 20 |
| Waiters, two with the inbox open | 4 |
| Kitchen, one for each station and one extra | 5 |
| Cashier, owner, manager | 3 |

For bursts I add 32 tables, only in the throw-away database. AGENTS.md rule 16 allows that.

## How it is measured

- **No new dependency.** Node's own HTTP client and the `socket.io-client` that is already installed.
- **Each simulated phone has its own address,** through an own gateway, as real phones do. Otherwise the address limits would be tested instead of the app. One extra run uses one shared address and expects refusals.
- **Open loop:** requests start by the clock, not when the last one ends. Otherwise a slow server would hide itself.
- **Three times are kept apart:** at the client, in the API, in the database.
- **Change to screen:** from the commit of the change to the moment another client holds the new data.
- **Enough samples:** at least 1,000 reads and 400 writes before a 95 % value is given, 1,000 of a kind for 99 %. Fewer: only middle and highest value.
- **Cold and warm apart.** Two minutes of warm-up do not count, but are reported.
- **Refusals are results.** 409, 410 and 429 are counted by code, never as success.
- **Real browsers:** a few beside the simulated ones, because a program does not draw a page.
- **Same computer:** generator, API and database share it. The result says so. It is no statement about a hosted system.

## After every run

The books are checked with SQL that shares no code with the app: every accepted request is one order, one bill a visit, paid equals payable, receipts equal payments, no number twice, nothing in the wrong visit, no event left over.

## Races

Races are not left to chance. The M3D to M3F tests hold one side at a fixed point and release it. Load runs are extra.

## If a target is missed

1. Repeat once on a quiet computer. Both runs stay.
2. Find where the time goes: waiting for a connection, database, API, computer.
3. Report **CONDITIONAL** with the smallest correction I can see. No tuning without your approval.
4. A broken hard rule stops everything at once.

A load test of limited length never proves that something cannot happen. The report will say what was seen.
