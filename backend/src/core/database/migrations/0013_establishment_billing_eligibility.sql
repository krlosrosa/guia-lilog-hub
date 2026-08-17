ALTER TABLE "establishment"."establishments"
  ADD COLUMN "billing_status" varchar(20),
  ADD COLUMN "billing_eligible" boolean DEFAULT true NOT NULL,
  ADD COLUMN "billing_eligible_until" timestamp with time zone,
  ADD COLUMN "billing_status_source" varchar(16),
  ADD COLUMN "billing_status_updated_at" timestamp with time zone;
--> statement-breakpoint
CREATE INDEX "establishments_vitrine_idx" ON "establishment"."establishments" ("city_id", "name")
  WHERE "is_active" = true
    AND "is_complete" = true
    AND "billing_eligible" = true
    AND "deleted_at" IS NULL;
