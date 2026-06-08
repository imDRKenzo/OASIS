ALTER TABLE "Item" ADD COLUMN "dateIssued" TIMESTAMP(3);

UPDATE "Item"
SET "dateIssued" = "deliveryDate"
WHERE "dateIssued" IS NULL;

ALTER TABLE "Item" ALTER COLUMN "dateIssued" SET NOT NULL;
