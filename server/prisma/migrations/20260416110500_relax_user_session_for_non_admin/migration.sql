-- Relax one-session constraint to support multi-device login for non-admin users.
DROP INDEX IF EXISTS "UserSession_userId_key";

-- Keep lookups by userId fast for session listing and cleanup.
CREATE INDEX IF NOT EXISTS "UserSession_userId_idx" ON "UserSession"("userId");
