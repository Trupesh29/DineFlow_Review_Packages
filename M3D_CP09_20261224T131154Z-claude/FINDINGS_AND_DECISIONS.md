# Findings and decisions

| ID | Level | Finding | Disposition |
|---|---|---|---|
| F-NEW-04 | P2 | Orders for the same dishes could deadlock | Reproduced (40P01), fixed, 20 of 20 repeats without one |
| C09-F-01 | P4 | `GET /staff/orders?status=` with an unknown status is not validated and ends as 500 (read in the source, not run) | Existed before; not in scope; not changed |
| C09-D-01 | - | A number that is already used is refused with 503, not skipped | A repeat means the sequence was put back; skipping would hide it |
| C09-D-02 | - | Causes are written to the server log, without order data | Otherwise nobody would learn why ordering stopped |
| C09-E-01 | - | The CP08 package compares folder listings with a hash that depends on reading order, so it differs without any change | Method corrected here. File counts were equal, and every indexed file was checked by content in CP08 |

Failed attempts are in `evidence/failed/`: wrong expectations or test data in my own tools and tests, none in the product.
