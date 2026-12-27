# Handoff to CP09

1. `order-number.ts` still makes the old numbers. Replace it with `nextval('public.order_display_number_seq')::text`; no fallback.
2. Error codes seen: exhausted 2200H, no right 42501, missing 42P01, repeated number 23505. Only these become 503 ORDER_NUMBER_UNAVAILABLE.
3. Reproduce the shared-dish deadlock before changing the lock.
4. Finish M3-MIG-02: the M3C build on a database that already holds new numbers.
5. Still NOT_RUN: MD-06 to MD-16, MD-18 to MD-20, MD-23.
