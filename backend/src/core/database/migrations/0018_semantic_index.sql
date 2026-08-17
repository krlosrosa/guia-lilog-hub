CREATE TYPE "establishment"."semantic_profile_confidence" AS ENUM('LOW', 'MEDIUM', 'HIGH');
--> statement-breakpoint
CREATE TYPE "establishment"."semantic_profile_source" AS ENUM('AI', 'OWNER');
--> statement-breakpoint
CREATE TYPE "establishment"."establishment_attribute_source" AS ENUM('OWNER', 'AI');
--> statement-breakpoint
CREATE TYPE "establishment"."embedding_index_status" AS ENUM('PENDING', 'INDEXED', 'STALE', 'FAILED');
--> statement-breakpoint
CREATE TABLE "establishment"."establishment_semantic_profiles" (
	"establishment_id" uuid PRIMARY KEY NOT NULL,
	"source_hash" char(64) NOT NULL,
	"services" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"specialties" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"suggested_category_id" uuid,
	"confidence" "establishment"."semantic_profile_confidence" NOT NULL,
	"source" "establishment"."semantic_profile_source" DEFAULT 'AI' NOT NULL,
	"model" varchar(120),
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "establishment"."establishment_embeddings" (
	"establishment_id" uuid PRIMARY KEY NOT NULL,
	"content_hash" char(64) NOT NULL,
	"embedding" vector(1536) NOT NULL,
	"model" varchar(120) NOT NULL,
	"dimensions" integer NOT NULL,
	"status" "establishment"."embedding_index_status" DEFAULT 'PENDING' NOT NULL,
	"failure_reason" varchar(512),
	"indexed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "establishment"."establishment_attributes" (
	"establishment_id" uuid NOT NULL,
	"attribute_id" uuid NOT NULL,
	"source" "establishment"."establishment_attribute_source" NOT NULL,
	CONSTRAINT "establishment_attributes_establishment_id_attribute_id_pk" PRIMARY KEY("establishment_id","attribute_id")
);
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_semantic_profiles" ADD CONSTRAINT "establishment_semantic_profiles_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_semantic_profiles" ADD CONSTRAINT "establishment_semantic_profiles_suggested_category_id_categories_id_fk" FOREIGN KEY ("suggested_category_id") REFERENCES "establishment"."categories"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_embeddings" ADD CONSTRAINT "establishment_embeddings_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_attributes" ADD CONSTRAINT "establishment_attributes_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_attributes" ADD CONSTRAINT "establishment_attributes_attribute_id_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "establishment"."attributes"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "establishment_embeddings_status_idx" ON "establishment"."establishment_embeddings" USING btree ("status");
--> statement-breakpoint
CREATE INDEX "establishment_embeddings_hnsw_idx" ON "establishment"."establishment_embeddings" USING hnsw ("embedding" vector_cosine_ops);
--> statement-breakpoint
CREATE INDEX "establishment_attributes_attribute_id_idx" ON "establishment"."establishment_attributes" USING btree ("attribute_id");
