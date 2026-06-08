-- Add quantity to Deployment (defaults to 1 so existing rows are not affected)
ALTER TABLE "Deployment" ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1;
