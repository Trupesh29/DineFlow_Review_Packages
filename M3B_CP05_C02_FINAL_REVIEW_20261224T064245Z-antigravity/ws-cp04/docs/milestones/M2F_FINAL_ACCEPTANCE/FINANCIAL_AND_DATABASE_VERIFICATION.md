# Financial and database verification

Run `20261216T094946Z-0ab284ab` collected a ₹178.50 obligation after unpaid closure. Manager reversal and re-settlement left one effective and one reversed payment and receipt. The original closure outcome and revoked credential remained intact. The next family's session, bill, orders and table snapshots were unchanged. A previously paid CLOSED visit was also reversed and re-settled, preserving SETTLED as its closure outcome. Cashier historical collection was denied in both cases.

The unpaid flow used direct API finalization after closure. The independent browser probe `historical-20261216T100246Z-1c689a02` found the newly closed bill was DRAFT with no current revision. The Manager UI offered neither finalization nor settlement. Direct API finalization and settlement succeeded. This is a material gap in the ordinary historical workflow.

The policy run accepted a valid same-bill adjustment and rejected cross-bill SQL with `bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey`. Duplicate credit failed with the bill-item uniqueness constraint. The race probe independently rejected the cross-restaurant relationship on the intended foreign key.

The committed upgrade command passed as `20261216T083450Z-a91d353e`. Its own assertions cover counts and settled total. The supplemental two-boundary probe `upgrade-20261216T085716Z-7c2416c9` compared full selected rows, including finalized unpaid and settled bills, credentials, kitchen history, immutable snapshots and relationships. It also preserved existing adjustment, exception and method-correction rows and migration checksums before rejecting an invalid composite relationship.
