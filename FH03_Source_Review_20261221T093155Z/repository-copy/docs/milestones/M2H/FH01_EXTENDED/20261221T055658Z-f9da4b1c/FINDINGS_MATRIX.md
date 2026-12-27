# Focused findings

| ID | Status | Evidence and required disposition |
|---|---|---|
| F-H01 (P1) | **OPEN** | Historical proxied Kitchen GET 504 remains confirmed in independent child `20261221T044301Z-0ac6f4d0`. Extended A/B/C produced no genuine 504 or causal defect. No behavior correction, corrected commit or default full acceptance exists. Capture a real incident with the new correlation fields before a minimal fix. |
| F-H02 (P1) | **Correction self-verified; independent closure pending** | Prior uncommitted registry/controller hashes unchanged. Previous failing-before/passing-after and targeted 35/35 preserved; current focused tests 8/8 PASS. Full committed acceptance and separate focused review remain pending behind F-H01. |

Controlled upstream-unavailable 502, the aborted stub request and the first Playwright launcher quote error are diagnostic controls/launcher failure, not new product findings. The prior nonblocking mobile focus observation was not reopened.
