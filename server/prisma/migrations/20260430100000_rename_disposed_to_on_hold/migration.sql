-- Rename ItemStatus enum value DISPOSED → ON_HOLD
-- PostgreSQL requires dropping the column default before altering the type,
-- because the default expression is bound to the old type.

-- Step 1: Drop the default so it no longer references the old type
ALTER TABLE "Item" ALTER COLUMN status DROP DEFAULT;

-- Step 2: Rename old type to a temporary name
ALTER TYPE "ItemStatus" RENAME TO "ItemStatus_old";

-- Step 3: Create the new type with ON_HOLD replacing DISPOSED
CREATE TYPE "ItemStatus" AS ENUM ('SERVICEABLE', 'UNSERVICEABLE', 'DEPLOYED', 'ON_HOLD');

-- Step 4: Migrate the column to the new type, converting DISPOSED rows to ON_HOLD
ALTER TABLE "Item"
  ALTER COLUMN status TYPE "ItemStatus"
  USING (
    CASE status::text
      WHEN 'DISPOSED' THEN 'ON_HOLD'::"ItemStatus"
      ELSE status::text::"ItemStatus"
    END
  );

-- Step 5: Restore the default using the new type
ALTER TABLE "Item" ALTER COLUMN status SET DEFAULT 'SERVICEABLE'::"ItemStatus";

-- Step 6: Drop the old type now that nothing references it
DROP TYPE "ItemStatus_old";
