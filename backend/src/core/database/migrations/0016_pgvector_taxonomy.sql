CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TYPE "establishment"."taxonomy_synonym_kind" AS ENUM('CATEGORY', 'ATTRIBUTE');
--> statement-breakpoint
CREATE TABLE "establishment"."categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"slug" varchar(120) NOT NULL,
	"name" varchar(255) NOT NULL,
	"legacy_enum" varchar(32),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "establishment"."attributes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "establishment"."taxonomy_synonyms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "establishment"."taxonomy_synonym_kind" NOT NULL,
	"target_id" uuid NOT NULL,
	"term" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "establishment"."categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "establishment"."categories"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_unique" ON "establishment"."categories" USING btree (lower("slug"));
--> statement-breakpoint
CREATE INDEX "categories_parent_id_idx" ON "establishment"."categories" USING btree ("parent_id");
--> statement-breakpoint
CREATE INDEX "categories_legacy_enum_idx" ON "establishment"."categories" USING btree ("legacy_enum");
--> statement-breakpoint
CREATE UNIQUE INDEX "attributes_slug_unique" ON "establishment"."attributes" USING btree (lower("slug"));
--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_synonyms_kind_target_term_unique" ON "establishment"."taxonomy_synonyms" USING btree ("kind", "target_id", lower("term"));
--> statement-breakpoint
CREATE INDEX "taxonomy_synonyms_target_id_idx" ON "establishment"."taxonomy_synonyms" USING btree ("target_id");
