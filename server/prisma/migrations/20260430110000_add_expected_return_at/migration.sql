-- Add expectedReturnAt to Deployment for tracking due dates and driving OVERDUE status
ALTER TABLE "Deployment" ADD COLUMN IF NOT EXISTS "expectedReturnAt" TIMESTAMP(3);
