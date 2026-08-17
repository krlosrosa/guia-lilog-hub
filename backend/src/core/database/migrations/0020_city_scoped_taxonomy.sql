ALTER TABLE "establishment"."categories" ADD COLUMN "city_id" uuid;
--> statement-breakpoint
ALTER TABLE "establishment"."attributes" ADD COLUMN "city_id" uuid;
--> statement-breakpoint
ALTER TABLE "establishment"."taxonomy_synonyms" ADD COLUMN "city_id" uuid;
--> statement-breakpoint
ALTER TABLE "establishment"."categories" ADD CONSTRAINT "categories_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."attributes" ADD CONSTRAINT "attributes_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."taxonomy_synonyms" ADD CONSTRAINT "taxonomy_synonyms_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
DROP INDEX "establishment"."categories_slug_unique";
--> statement-breakpoint
CREATE UNIQUE INDEX "categories_global_slug_unique" ON "establishment"."categories" USING btree (lower("slug")) WHERE "city_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "categories_city_slug_unique" ON "establishment"."categories" USING btree ("city_id", lower("slug")) WHERE "city_id" IS NOT NULL;
--> statement-breakpoint
DROP INDEX "establishment"."attributes_slug_unique";
--> statement-breakpoint
CREATE UNIQUE INDEX "attributes_global_slug_unique" ON "establishment"."attributes" USING btree (lower("slug")) WHERE "city_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "attributes_city_slug_unique" ON "establishment"."attributes" USING btree ("city_id", lower("slug")) WHERE "city_id" IS NOT NULL;
--> statement-breakpoint
DROP INDEX "establishment"."taxonomy_synonyms_kind_target_term_unique";
--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_synonyms_global_kind_target_term_unique" ON "establishment"."taxonomy_synonyms" USING btree ("kind", "target_id", lower("term")) WHERE "city_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_synonyms_city_kind_target_term_unique" ON "establishment"."taxonomy_synonyms" USING btree ("city_id", "kind", "target_id", lower("term")) WHERE "city_id" IS NOT NULL;
--> statement-breakpoint
CREATE TABLE "establishment"."city_taxonomy_activations" (
	"city_id" uuid NOT NULL,
	"target_kind" "establishment"."taxonomy_synonym_kind" NOT NULL,
	"target_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "city_taxonomy_activations_pk" PRIMARY KEY("city_id","target_kind","target_id")
);
--> statement-breakpoint
ALTER TABLE "establishment"."city_taxonomy_activations" ADD CONSTRAINT "city_taxonomy_activations_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "city_taxonomy_activations_target_idx" ON "establishment"."city_taxonomy_activations" USING btree ("target_kind","target_id");
--> statement-breakpoint
CREATE INDEX "categories_city_id_idx" ON "establishment"."categories" USING btree ("city_id");
