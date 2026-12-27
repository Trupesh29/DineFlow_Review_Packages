# M3G-C02-F-01: the API process can end by itself in native code (exists before this change)
**Seen:** old version (beb3b47), run `end-both`, lane 0, round 50, 2026-12-26 05:34:44 UTC: exit code 3221226505 (0xC0000409), no message, no JavaScript error, no Windows crash record. Six sign-ins sent at once got ECONNRESET, everything afterwards ECONNREFUSED. A gateway shows that as 502.
**Rate here:** 1 of 284 starts of the old version, 0 of 344 of the candidate (60 + 284). Too few to say that either version is better.
**Same picture, exit code not recorded:** T3 diagnostic 1 (six sign-ins, 502) and the first M3 gate run (guest page, 502), both on the candidate. Consistent with this finding, not proven to be it.
**Ruled out:** expired connections between gateway and API (`gap.json`), broken database connections (`cut2-*.json`), a refusal by the new limit (sign-in and guest menu do not pass it; no change had been sent before diagnostic 1).
**Not proven:** the native part. Sign-in checks passwords with argon2 0.45.3; alone it passed 370 processes with six checks each (`argon-alone.json`), too few at this rate.
**Conditions:** Windows, Node 24.13.1. The repository names Node 24.24.0; that version and Linux were not tested for this.
**Effect:** everybody loses the server until something starts it again. Nothing half written was seen. Belongs to the hosting obligations too: automatic restart.
