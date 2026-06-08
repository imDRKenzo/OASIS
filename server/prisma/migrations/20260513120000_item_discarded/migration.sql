-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "discardedAt" TIMESTAMP(3),
ADD COLUMN     "discardedById" TEXT;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_discardedById_fkey" FOREIGN KEY ("discardedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Item_discardedAt_idx" ON "Item"("discardedAt");
