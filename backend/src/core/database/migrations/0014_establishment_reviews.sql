CREATE TYPE "establishment"."review_report_reason" AS ENUM('OFFENSIVE', 'FAKE_OR_SPAM', 'NOT_A_CUSTOMER', 'OTHER');
--> statement-breakpoint
CREATE TYPE "establishment"."review_report_status" AS ENUM('PENDING', 'ACCEPTED', 'REJECTED');
--> statement-breakpoint
CREATE TABLE "establishment"."establishment_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establishment_id" uuid NOT NULL,
	"rating" smallint NOT NULL,
	"comment" varchar(1000),
	"author_display_name" varchar(120) NOT NULL,
	"author_contact" varchar(255),
	"reply_text" varchar(1000),
	"replied_at" timestamp with time zone,
	"reply_updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "establishment_reviews_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5)
);
--> statement-breakpoint
CREATE TABLE "establishment"."establishment_review_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"reported_by_owner_id" uuid NOT NULL,
	"reason" "establishment"."review_report_reason" NOT NULL,
	"description" varchar(500),
	"status" "establishment"."review_report_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_reviews" ADD CONSTRAINT "establishment_reviews_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_review_reports" ADD CONSTRAINT "establishment_review_reports_review_id_establishment_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "establishment"."establishment_reviews"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "establishment"."establishment_review_reports" ADD CONSTRAINT "establishment_review_reports_reported_by_owner_id_establishment_owners_id_fk" FOREIGN KEY ("reported_by_owner_id") REFERENCES "establishment"."establishment_owners"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "establishment_reviews_establishment_created_idx" ON "establishment"."establishment_reviews" USING btree ("establishment_id", "created_at" DESC);
--> statement-breakpoint
CREATE INDEX "establishment_reviews_establishment_rating_idx" ON "establishment"."establishment_reviews" USING btree ("establishment_id", "rating");
--> statement-breakpoint
CREATE UNIQUE INDEX "establishment_review_reports_pending_review_unique" ON "establishment"."establishment_review_reports" USING btree ("review_id") WHERE "status" = 'PENDING' AND "deleted_at" IS NULL;
