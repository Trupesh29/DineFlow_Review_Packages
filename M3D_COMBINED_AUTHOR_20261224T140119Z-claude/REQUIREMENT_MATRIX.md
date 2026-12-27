# The 16 requirements of M3D

Titles are the exact registry texts. Every status is the author's own; none is independent.

| Requirement | Title | Priority | Checkpoint | Proof on the final candidate | Status |
|---|---|---|---|---|---|
| M3-GST-01 | Guest has Menu, Orders, Service and Bill with a contextual cart, search, categories, photos and details | P2 | CP10 | browser menu journey | AUTHOR_VERIFIED |
| M3-GST-02 | Cart is bound to QR and visit; only submitted quantities are cleared | P1 | CP10 | guest units; browser turnover, lost | AUTHOR_VERIFIED |
| M3-GST-03 | Server pricing is authoritative; unavailable dishes are refused by name, never substituted | P1 | CP10 | integration, guest and POS | AUTHOR_VERIFIED |
| M3-GST-04 | Price-required dishes offer staff assistance; only verified dietary data is shown | P2 | CP10 | guest unit; browser states | AUTHOR_VERIFIED |
| M3-GST-05 | Guests follow item-level progress, further rounds, service requests without duplicates, bill and receipt | P1 | CP10 | browser states, menu, notes | AUTHOR_VERIFIED |
| M3-GST-06 | R04 submission safety is kept: immutable attempt, reconcile, no automatic resend | P1 | CP10 | guest units; reconciliation; browser lost, nolocks | AUTHOR_VERIFIED |
| M3-GST-07 | Kitchen can mark its own station's dishes sold out (F-NEW-09) | P3 | CP11 | 10 integration checks; 11 screen checks; browser soldout | AUTHOR_VERIFIED |
| M3-NOTE-01 | Bounded optional notes are normalized the same way for guest and POS | P1 | CP10 | 20 unit checks; integration; retry across versions | AUTHOR_VERIFIED |
| M3-NOTE-03 | Different notes make different lines and are part of the immutable payload | P1 | CP10 | guest unit; integration | AUTHOR_VERIFIED |
| M3-NOTE-04 | Notes reach only the assigned station, render as text and never change price | P1 | CP10 | integration by request and socket; browser notes | AUTHOR_VERIFIED |
| M3-NOTE-05 | Note fields state that a note is a request, not an allergy guarantee | P2 | CP10 | guest units; browser notes | AUTHOR_VERIFIED |
| M3-SYNC-06 | Concurrent orders for the same dishes cannot deadlock | P2 | CP09 | 8 checks, in integration and gate; 20 repeats in CP09 | AUTHOR_VERIFIED |
| M3-SYNC-07 | Order display numbers are allocated uniquely by the database; historical numbers are kept | P1 | CP09 | 18 checks; 576 orders through two processes | AUTHOR_VERIFIED |
| M3-FIN-01 | Guest and POS lines form one bill in integer paise with component half-up tax | P0 | CP09 | T1 to T8 and an independent recomputation, again on the final copy | AUTHOR_VERIFIED |
| M3-MIG-01 | One additive migration; applied migrations untouched; historical rows unchanged | P1 | CP08 | migration checks (reused: every input unchanged); fresh migration and seed again | AUTHOR_VERIFIED |
| M3-MIG-02 | The previous application still works on the new schema, so rollback is possible | P1 | CP08, CP09 | M3C build beside new numbers and back, again on the final copy | AUTHOR_VERIFIED |

The registry says of M3-GST-07: "Becomes mandatory only if D-09 is approved". The owner approved D-09.

Physical-phone tests named by some rows (M3-PH06 to PH10, PH14 to PH16) belong to M3-PH12 in M3G and are **NOT_RUN**.
