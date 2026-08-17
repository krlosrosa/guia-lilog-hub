DO $$ BEGIN
  CREATE TYPE "establishment"."establishment_classification_source" AS ENUM('OWNER', 'CURATION');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "establishment"."establishments" ADD COLUMN IF NOT EXISTS "category_source" "establishment"."establishment_classification_source";
