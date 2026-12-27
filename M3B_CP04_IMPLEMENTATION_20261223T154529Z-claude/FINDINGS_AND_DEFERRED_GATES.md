# Findings and deferred gates

| ID | By reading | At run time | Now |
|---|---|---|---|
| F-NEW-03 (P2) | yes | **reproduced** | Fixed, verified by author |
| F-NEW-07 (P2) | yes | **reproduced** | Fixed, verified by author |
| CP04-P-01 expired shown as unverified | yes | reproduced | Fixed |
| CP04-P-02 false and double expiry events | yes | reproduced | Fixed |
| CP04-P-03 clock before locks | yes | reproduced | Fixed, bill lock included |
| CP04-P-04 reject and withdraw unguarded | yes | reproduced | Fixed |
| CP04-P-05 reason sent to the guest | yes | reproduced | Fixed |
| CP03-F-02 limiter | yes | **reproduced for the first time, end to end** | Fixed |

"Fixed" is the author's finding. Independent acceptance is open.

## Open

| Item | Where |
|---|---|
| **CP03-F-01**: unverified old order stranded when another phone claims; staff screen recovery; caller migration | **CP05**, mandatory |
| **`POST /guest/orders/initial`** still mounted | **CP05**, blocks release |
| G06 record and older admission assertions | CP05 |
| CP03-F-03: pair the preflight with migration status and constraint checks | Before cutover |
| Live update of other staff screens; must not forward the release reason | M3C |
| R04I-C-02 / R04I-C-04 / R04F-A13 | M3D / M3E / M3F |
| RAM-UPG-F01, M3-G-REG-04, full M1 and M2 gates | M3G |
| G05-REQ-11 | M4 |
| Independent CP03 base check, printed codes and phones, response times | NOT_RUN |

No new finding was left unfixed inside the scope.
