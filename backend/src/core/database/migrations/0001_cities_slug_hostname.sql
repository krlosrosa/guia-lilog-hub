ALTER TABLE "app"."cities" ADD COLUMN "slug" varchar(64);--> statement-breakpoint
ALTER TABLE "app"."cities" ADD COLUMN "hostname" varchar(255);--> statement-breakpoint
UPDATE "app"."cities"
SET "slug" = lower(
  regexp_replace(trim("name"), '[^a-zA-Z0-9]+', '-', 'g') || '-' || lower("state_code")
)
WHERE "slug" IS NULL;--> statement-breakpoint
UPDATE "app"."cities" AS c
SET "slug" = left(c."slug", 50) || '-' || left(replace(c."id"::text, '-', ''), 8)
FROM (
  SELECT "id", row_number() OVER (PARTITION BY lower("slug") ORDER BY "created_at") AS rn
  FROM "app"."cities"
) AS d
WHERE c."id" = d."id" AND d.rn > 1;--> statement-breakpoint
UPDATE "app"."cities"
SET "slug" = 'city-' || left(replace("id"::text, '-', ''), 12)
WHERE "slug" IS NULL OR trim("slug") = '';--> statement-breakpoint
ALTER TABLE "app"."cities" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "cities_slug_unique" ON "app"."cities" USING btree (lower("slug"));--> statement-breakpoint
CREATE UNIQUE INDEX "cities_hostname_unique" ON "app"."cities" USING btree (lower("hostname")) WHERE "app"."cities"."hostname" is not null;
