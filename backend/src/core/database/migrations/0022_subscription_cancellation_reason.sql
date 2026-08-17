ALTER TABLE "billing"."subscriptions" ADD COLUMN IF NOT EXISTS "cancellation_reason" varchar(80);
--> statement-breakpoint
ALTER TABLE "billing"."subscriptions" ADD COLUMN IF NOT EXISTS "cancellation_notes" varchar(500);
