-- Step 1: Add accountablePersonId column to Item (nullable first so existing rows don't break)
ALTER TABLE "Item" ADD COLUMN IF NOT EXISTS "accountablePersonId" TEXT;

-- Step 2: Assign any NULL accountablePersonId to the first available accountable person
UPDATE "Item"
SET "accountablePersonId" = (
  SELECT id FROM "AccountablePerson" ORDER BY "createdAt" ASC LIMIT 1
)
WHERE "accountablePersonId" IS NULL;

-- Step 3: Enforce NOT NULL
ALTER TABLE "Item" ALTER COLUMN "accountablePersonId" SET NOT NULL;

-- Step 4: Add FK for Item -> AccountablePerson (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Item_accountablePersonId_fkey'
  ) THEN
    ALTER TABLE "Item"
      ADD CONSTRAINT "Item_accountablePersonId_fkey"
      FOREIGN KEY ("accountablePersonId")
      REFERENCES "AccountablePerson"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- Step 5: Create ItemAccountabilityHistory table
CREATE TABLE IF NOT EXISTS "ItemAccountabilityHistory" (
    "id"                  TEXT NOT NULL,
    "itemId"              TEXT NOT NULL,
    "accountablePersonId" TEXT NOT NULL,
    "assignedById"        TEXT NOT NULL,
    "assignedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note"                TEXT,

    CONSTRAINT "ItemAccountabilityHistory_pkey" PRIMARY KEY ("id")
);

-- Step 6: Indexes (idempotent)
CREATE INDEX IF NOT EXISTS "ItemAccountabilityHistory_itemId_idx"
  ON "ItemAccountabilityHistory"("itemId");

CREATE INDEX IF NOT EXISTS "ItemAccountabilityHistory_accountablePersonId_idx"
  ON "ItemAccountabilityHistory"("accountablePersonId");

-- Step 7: Foreign keys for ItemAccountabilityHistory (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ItemAccountabilityHistory_itemId_fkey'
  ) THEN
    ALTER TABLE "ItemAccountabilityHistory"
      ADD CONSTRAINT "ItemAccountabilityHistory_itemId_fkey"
      FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ItemAccountabilityHistory_accountablePersonId_fkey'
  ) THEN
    ALTER TABLE "ItemAccountabilityHistory"
      ADD CONSTRAINT "ItemAccountabilityHistory_accountablePersonId_fkey"
      FOREIGN KEY ("accountablePersonId") REFERENCES "AccountablePerson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ItemAccountabilityHistory_assignedById_fkey'
  ) THEN
    ALTER TABLE "ItemAccountabilityHistory"
      ADD CONSTRAINT "ItemAccountabilityHistory_assignedById_fkey"
      FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
