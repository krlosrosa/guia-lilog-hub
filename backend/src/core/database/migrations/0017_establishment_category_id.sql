ALTER TABLE "establishment"."establishments" ADD COLUMN "category_id" uuid;
--> statement-breakpoint
ALTER TABLE "establishment"."establishments" ADD CONSTRAINT "establishments_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "establishment"."categories"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
UPDATE "establishment"."establishments" AS e
SET "category_id" = c.id
FROM "establishment"."categories" AS c
WHERE e.category::text = c.legacy_enum
  AND c.parent_id IS NULL
  AND c.deleted_at IS NULL;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "establishment"."establishments" e
    WHERE e.category IS NOT NULL
      AND e.category_id IS NULL
      AND e.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'establishment category enum value without matching taxonomy root category';
  END IF;
END $$;
