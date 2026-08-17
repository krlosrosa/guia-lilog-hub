SET search_path TO app, public;--> statement-breakpoint
ALTER TABLE "app"."establishments" ADD COLUMN "location" geography(Point,4326);--> statement-breakpoint
ALTER TABLE "app"."establishments" ADD COLUMN "address_city" varchar(100);--> statement-breakpoint
ALTER TABLE "app"."establishments" ADD COLUMN "address_state" varchar(2);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "establishments_location_gist" ON "app"."establishments" USING gist ("location");
