-- M2F-A06: Enforce that BillAdjustment references a BillItem belonging to the same Bill and Restaurant.
-- Fail clearly if any inconsistent existing adjustment rows are present.
DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT count(*) INTO bad_count
  FROM "bill_adjustments" ba
  LEFT JOIN "bill_items" bi
    ON bi."id" = ba."bill_item_id"
   AND bi."bill_id" = ba."bill_id"
   AND bi."restaurant_id" = ba."restaurant_id"
  WHERE bi."id" IS NULL;

  IF bad_count > 0 THEN
    RAISE EXCEPTION 'Cannot apply M2F-A06 composite FK: % inconsistent bill_adjustments rows exist.', bad_count;
  END IF;
END $$;

-- Add composite unique key on bill_items (restaurant_id, bill_id, id)
ALTER TABLE "bill_items"
  ADD CONSTRAINT "bill_items_restaurant_id_bill_id_id_key" UNIQUE ("restaurant_id", "bill_id", "id");

-- Drop previous FK that did not bind bill_id
ALTER TABLE "bill_adjustments"
  DROP CONSTRAINT IF EXISTS "bill_adjustments_bill_item_id_restaurant_id_fkey";

-- Enforce composite unique key and composite FK binding (restaurant_id, bill_id, bill_item_id) -> bill_items (restaurant_id, bill_id, id)
ALTER TABLE "bill_adjustments"
  ADD CONSTRAINT "bill_adjustments_restaurant_id_bill_id_bill_item_id_key" UNIQUE ("restaurant_id", "bill_id", "bill_item_id");

ALTER TABLE "bill_adjustments"
  ADD CONSTRAINT "bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey"
  FOREIGN KEY ("restaurant_id", "bill_id", "bill_item_id")
  REFERENCES "bill_items"("restaurant_id", "bill_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
