CREATE TYPE "app"."auth_provider" AS ENUM('LOCAL', 'GOOGLE');--> statement-breakpoint
ALTER TYPE "app"."user_role" ADD VALUE 'ESTABLISHMENT_OWNER';--> statement-breakpoint
ALTER TABLE "app"."users" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."users" ADD COLUMN "auth_provider" "app"."auth_provider" DEFAULT 'LOCAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."users" ADD COLUMN "external_id" varchar(255);--> statement-breakpoint
CREATE UNIQUE INDEX "users_external_id_unique" ON "app"."users" USING btree ("external_id") WHERE "external_id" is not null;--> statement-breakpoint
CREATE TYPE "app"."establishment_category" AS ENUM('RESTAURANT', 'BEAUTY', 'HEALTH', 'FASHION', 'SERVICES', 'OTHER');--> statement-breakpoint
CREATE TABLE "app"."establishment_owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(20),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "establishment_owners_user_id_unique" UNIQUE("user_id")
);--> statement-breakpoint
CREATE TABLE "app"."establishments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"slug" varchar(120) NOT NULL,
	"description" varchar(300),
	"category" "app"."establishment_category",
	"cep" varchar(9),
	"street" varchar(255),
	"number" varchar(20),
	"complement" varchar(255),
	"neighborhood" varchar(255),
	"cover_photo_key" varchar(512),
	"logo_key" varchar(512),
	"business_hours" jsonb,
	"phone" varchar(20),
	"whatsapp" varchar(20),
	"email" varchar(255),
	"instagram_or_site" varchar(255),
	"is_complete" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "app"."establishment_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establishment_id" uuid NOT NULL,
	"storage_key" varchar(512) NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "app"."establishment_owners" ADD CONSTRAINT "establishment_owners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."establishments" ADD CONSTRAINT "establishments_owner_id_establishment_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."establishment_owners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."establishments" ADD CONSTRAINT "establishments_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "app"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."establishment_photos" ADD CONSTRAINT "establishment_photos_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "app"."establishments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "establishments_city_slug_unique" ON "app"."establishments" USING btree ("city_id", lower("slug"));--> statement-breakpoint
CREATE INDEX "establishments_owner_id_idx" ON "app"."establishments" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "establishment_photos_establishment_sort_unique" ON "app"."establishment_photos" USING btree ("establishment_id", "sort_order");
