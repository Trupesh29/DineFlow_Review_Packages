# R04 command and evidence ledger

All commands were read-only except creating this new owner-only report package and copying owner-supplied reports/screenshots into it. No test runner, application server, database migration/seed or source edit was invoked. Numeric exit codes are recorded where captured; exploratory commands whose wrapper did not retain a numeric exit are marked unknown instead of inferred.

| Step | Command or operation | Result / exit |
|---|---|---|
| C01 | Read consolidated prompt; S1, S2, S2B, S3; R04-P01 manifest/readiness; M2 freeze and source | PASS, 0 |
| C02 | git status, HEAD/tree, tag objects and accepted app diff | PASS, 0; HEAD 9ce0f7c; accepted a781987; only eight documentation paths differ; tracked/staged 0; untracked 1118; ten annotated tags |
| C03 | C/D/F free-space query | PASS, 0; 52.98 / 57.66 / 54.67 GiB |
| C04 | Docker inspection in default sandbox | BLOCKED by local Docker pipe permission; no runtime action taken; numeric wrapper exit not retained |
| C05 | Authorized read-only docker inspect of named R04 PostgreSQL/Nginx containers and volume | PASS, 0; container IDs and loopback bindings match manifest |
| C06 | Read-only transaction: current_database/current_user/rolsuper | PASS, 0; dineflow_verify_r04_20261222t1305 / dineflow_r04_audit / false |
| C07 | Read-only T1/T2/T3/T4/T5/T6 visit and T1 blocker queries | PASS, 0; T1 settled 19950, pending 0, active tasks 0, BILL acknowledged |
| C08 | Read-only T2/config/roster query with roles.name column | SQL ERROR; column absent, transaction aborted; no writes; exact psql exit not retained |
| C09 | Corrected read-only roster/T2 request query using roles.key | PASS, 0; six audit accounts; no T2 service request rows |
| C10 | Read-only comparison of all 106 menu price/status/availability rows to versioned seed | PASS, 0; zero mismatches |
| C11 | Source PDF SHA-256 compared to source-manifest.json | PASS, 0; exact match E7AC30E4F87CDC5FAF6BFE4FA7EF4F2438355CA79404CF5B84EA60C584061744 |
| C12 | Create new R04 diagnosis namespace with protected owner/SYSTEM/Administrators ACL | PASS, 0 |
| C13 | First evidence-copy command | FAIL, 1; New-Item -LiteralPath unsupported; no source evidence was changed or copied |
| C14 | Corrected evidence-copy command, source/copy SHA-256 comparison | PASS, 0; 4 reports + 23 referenced screenshots copied; 27/27 hashes matched |
| C14A | Copy ten exact clipboard attachments and extend evidence index | PASS, 0; 37/37 hashes matched |
| C15 | Initial final read-only status query | SQL ERROR; ambiguous status column; no writes; exact psql exit not retained |
| C16 | Corrected final read-only T1/T2 query and Docker resource inspection | PASS, 0; T1/T2 values unchanged, named containers/volume unchanged |
| C17 | Review W3C WCAG 2.2 target-size criterion and WAI modal-dialog pattern | PASS, read-only web review |
| C18 | Write final diagnosis, findings, correction matrix and package records | PASS; new package only |

## Reproducible read-only SQL observations

- T1: CLOSING / OCCUPIED; bill SETTLED 19950; pending orders 0; active unserved tasks 0; WATER COMPLETED 1; BILL ACKNOWLEDGED 1.
- T2: OPEN / OCCUPIED; bill DRAFT 0; pending orders 0; active tasks 0; no service-request row.
- T3: CLOSED / UNPAID_EXCEPTION; table AVAILABLE; bill SETTLED 6300.
- T4: OPEN / OCCUPIED; bill DRAFT 13650. T5: OPEN / OCCUPIED; bill DRAFT 0. T6: OPEN / OCCUPIED; bill DRAFT 6300.
- Counts: categories 16; menu items 106 (FIXED 104, PRICE_REQUIRED 2); active stations 4; areas 2; tables 8; users 6.
- All SQL used BEGIN READ ONLY and ROLLBACK against the validated R04 database. No credential, cookie, token or password is included in this ledger.

## Evidence and checks not executed

No fresh browser geometry, keyboard, screen reader, API mutation, direct station write/subscription, forced reconnect or protected database fingerprint was collected. The R04 API PID was absent and no application process was started. The original R04 audit database, visits, prior review packages and frozen repository evidence remain in place.

