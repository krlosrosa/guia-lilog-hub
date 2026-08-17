ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "proposed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "approved_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "approved_by_user_id" uuid;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "rejected_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "rejected_by_user_id" uuid;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "proposed_films_count" integer;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD COLUMN "proposed_sessions_count" integer;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD CONSTRAINT "extraction_templates_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "identity"."users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."extraction_templates" ADD CONSTRAINT "extraction_templates_rejected_by_user_id_users_id_fk" FOREIGN KEY ("rejected_by_user_id") REFERENCES "identity"."users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "extraction_templates_cinema_proposed_unique" ON "cinema"."extraction_templates" USING btree ("cinema_id") WHERE "status" = 'PROPOSED';
