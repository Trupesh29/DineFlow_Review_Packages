# Handoff to CP10

1. Requirements: M3-GST-01 to 06, M3-NOTE-01, 03, 04, 05. The rule for notes is in the registry (M3-U-NOTE-01): trim, collapse whitespace, strip control and bidi override characters, keep Indic joiners, 240 limit.
2. A retry begun before the upgrade must replay, not 409 (M3-I-NOTE-04). The request hash is made from the parsed request, so notes must be cleaned after the hash.
3. The staff POS has no note field. Adding one is M3-NOTE-02, which the registry assigns to **M3E**. CP10 must not add it.
4. CP09 touches order creation and quotation. Repeat its tests if CP10 changes those files.
