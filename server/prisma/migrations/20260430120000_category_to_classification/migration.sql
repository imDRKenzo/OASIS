-- Category → Classification: rename table/columns, drop redundant Item.classification string

-- Drop FK from Item to Category (column still named categoryId)
ALTER TABLE "Item" DROP CONSTRAINT IF EXISTS "Item_categoryId_fkey";

-- Rename FK column on Item
ALTER TABLE "Item" RENAME COLUMN "categoryId" TO "classificationId";

-- Rename lookup table
ALTER TABLE "Category" RENAME TO "Classification";

-- Rename constraints / index on Classification (names stayed from Category)
ALTER TABLE "Classification" RENAME CONSTRAINT "Category_pkey" TO "Classification_pkey";
ALTER INDEX "Category_name_key" RENAME TO "Classification_name_key";

-- Recreate FK with new names
ALTER TABLE "Item" ADD CONSTRAINT "Item_classificationId_fkey"
  FOREIGN KEY ("classificationId") REFERENCES "Classification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Remove free-text classification (replaced by Classification relation)
ALTER TABLE "Item" DROP COLUMN IF EXISTS "classification";
