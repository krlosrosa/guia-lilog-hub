CREATE TYPE "cinema"."extraction_template_status" AS ENUM('ACTIVE', 'SUPERSEDED', 'REJECTED');
--> statement-breakpoint
CREATE TABLE "cinema"."extraction_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cinema_id" uuid NOT NULL,
	"host" varchar(255) NOT NULL,
	"version" integer NOT NULL,
	"status" "cinema"."extraction_template_status" NOT NULL,
	"definition" jsonb NOT NULL,
	"induced_from_run_id" uuid,
	"self_check_score" numeric(4, 3) NOT NULL,
	"success_count" integer DEFAULT 0 NOT NULL,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD CONSTRAINT "extraction_templates_cinema_id_cinemas_id_fk" FOREIGN KEY ("cinema_id") REFERENCES "cinema"."cinemas"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD CONSTRAINT "extraction_templates_induced_from_run_id_collection_runs_id_fk" FOREIGN KEY ("induced_from_run_id") REFERENCES "cinema"."collection_runs"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "extraction_templates_cinema_version_unique" ON "cinema"."extraction_templates" USING btree ("cinema_id","version");
--> statement-breakpoint
CREATE UNIQUE INDEX "extraction_templates_cinema_active_unique" ON "cinema"."extraction_templates" USING btree ("cinema_id") WHERE "status" = 'ACTIVE';
--> statement-breakpoint
CREATE INDEX "extraction_templates_host_idx" ON "cinema"."extraction_templates" USING btree ("host");
--> statement-breakpoint
ALTER TABLE "cinema"."collection_runs" ADD COLUMN "extraction_layer" varchar(32);
--> statement-breakpoint
ALTER TABLE "cinema"."collection_runs" ADD COLUMN "template_version" integer;
--> statement-breakpoint
ALTER TABLE "cinema"."collection_runs" ADD COLUMN "force_ai" boolean DEFAULT false NOT NULL;
