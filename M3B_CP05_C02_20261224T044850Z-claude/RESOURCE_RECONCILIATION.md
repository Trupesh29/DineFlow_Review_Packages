# Resources before and after

| | Result |
|---|---|
| Protected tables | 95 identical, read in read-only sessions |
| Older databases, migrations | 12 and 10 identical |
| Containers, volumes, networks | 6, 19, 6 identical |
| HEAD, refs, 11 tags | identical; nothing staged |
| Older untracked files | 1,118 identical, list hash 6944461c… |
| Candidate files | 55 of 57 byte-identical to C01; the two test files changed (`evidence/green/product-unchanged.txt`) |
| Review packages | same files, hashes and findings as before |
| Own server, volume, network, temporary databases | removed, none left |

The start values are those of this session. Docker had restarted at 04:11 UTC, before it began (`BASELINE_AND_OVERLAY_MANIFEST.md`).

**Two notes on the evidence.** `provenance-before.txt` lacks its line "volumes 19 networks 6", because the printout was cut short; `resources-before.json` has the full list. The application logs were left out of this package, as the order asks for private material.
