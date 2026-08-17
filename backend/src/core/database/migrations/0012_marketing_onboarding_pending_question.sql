ALTER TABLE "marketing"."onboarding_sessions"
ADD COLUMN IF NOT EXISTS "pending_question" jsonb;
