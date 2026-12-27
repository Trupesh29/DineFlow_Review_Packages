# Isolation

- Fresh copy of commit `beb3b47`, clean before every run. The repository itself was only read.
- Own PostgreSQL 17 server, label and system number checked at each start. The three protected servers have other numbers (`evidence/isolation/isolation.json`).
- The adapter sends connections for the shared test port to the own server and refuses the protected ones: 320 of 320 rules (`evidence/isolation/policy-test.json`).
- Clients have their own loopback addresses. No address header was forged and no limit switched off; NG-14 shows the limit working.
- W9 only: the own server limited to 512 MiB (`evidence/load/W9-server-limit.txt`), 5 GiB afterwards. No other container was touched.
