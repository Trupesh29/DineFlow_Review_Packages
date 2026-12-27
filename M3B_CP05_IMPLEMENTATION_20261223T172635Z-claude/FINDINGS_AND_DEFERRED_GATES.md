# Findings and open gates

## Needs the owner's decision

**R04I-C-02 (P2, assigned to M3D): two orders in the same second can get the same number.** Order numbers are the time to the second plus three random digits, and must be unique. When two match, the second order fails with HTTP 500 and is not saved.

- Seen five times in this checkpoint, each time proven by PostgreSQL's own log. It is not caused by CP05: it also happened on d4c46dd.
- It made three mandatory runs of the candidate fail on one test each. The repeats passed.
- A guest who hits it sees an error and can send again. It becomes likelier the busier the restaurant is.
- It will also make independent reruns and the new gate fail now and then.
- Fixing it is small, but belongs to M3D, so it was not touched.

## Closed by CP05, subject to independent acceptance
CP03-F-01 (stranded orders), CP04-R-01 (fixture leak), CP05-P-01 (missing gate), the m2e check (D5-12), M3-I-ACC-06 as superseded by D5-1.

## New observations
| Observation | Status |
|---|---|
| Migration `20261213140000_m2b…` has mixed line endings on this computer | Handled in the preflight; file not touched |
| Between about 17:46 and 17:56 UTC the whole computer was about ten times slower; three tests hit time limits | Cause unknown; control runs right after were normal |
| Bodies that are not JSON (400) or too large (413) are refused before any route, also on the retired one | Same as every route; C5-LEG-02 |
| The shared cleanup helper waits five seconds per process that was already stopped by a signal | Worked around in the gate; helper not changed |

## Still open, not claimed closed
| Item | Belongs to |
|---|---|
| CP03-F-03: actual cutover on the real database | Owner, later |
| Independent acceptance, including C5-IND-01 and C5-IND-02 | Antigravity |
| Waiter verification, replacement and promotion routes; the check of old first orders; live staff updates | M3C |
| R04I-C-02 | M3D, or earlier if the owner decides |
| R04I-C-04 | M3E |
| R04F-A13 | M3F |
| RAM-UPG-F01, M3-G-REG-04, full M1 and M2 gates, load, real phones and printed codes, response time | M3G |
| G05-REQ-11 | M4 |
| Push, tag, deployment | Owner |
