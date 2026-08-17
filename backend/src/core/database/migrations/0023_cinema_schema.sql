CREATE SCHEMA IF NOT EXISTS "cinema";
--> statement-breakpoint
CREATE TYPE "cinema"."agenda_status" AS ENUM('DRAFT', 'FINALIZED');
--> statement-breakpoint
CREATE TYPE "cinema"."collection_status" AS ENUM('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED');
--> statement-breakpoint
CREATE TABLE "cinema"."cinemas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"establishment_id" uuid,
	"name" varchar(255) NOT NULL,
	"address_line" varchar(512),
	"programming_url" varchar(2048),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cinema"."weekly_agendas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cinema_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"week_end" date NOT NULL,
	"status" "cinema"."agenda_status" DEFAULT 'DRAFT' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "weekly_agendas_week_end_check" CHECK ("week_end" = "week_start" + 6)
);
--> statement-breakpoint
CREATE TABLE "cinema"."agenda_films" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agenda_id" uuid NOT NULL,
	"title" varchar(512) NOT NULL,
	"synopsis" text,
	"duration_minutes" integer,
	"age_rating" varchar(32),
	"ticket_url" varchar(2048),
	"poster_key" varchar(512),
	"poster_source_url" varchar(2048),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"field_sources" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cinema"."agenda_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"film_id" uuid NOT NULL,
	"session_date" date NOT NULL,
	"start_time" time NOT NULL,
	"room" varchar(64),
	"format" varchar(64),
	"price_full_cents" integer,
	"price_half_cents" integer,
	"field_sources" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "cinema"."collection_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cinema_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"source_url" varchar(2048) NOT NULL,
	"status" "cinema"."collection_status" DEFAULT 'PENDING' NOT NULL,
	"failure_reason" varchar(64),
	"films_count" integer,
	"sessions_count" integer,
	"payload" jsonb,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cinema"."collection_quota" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"period_ym" varchar(7) NOT NULL,
	"collections_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cinema"."cinemas" ADD CONSTRAINT "cinemas_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."cinemas" ADD CONSTRAINT "cinemas_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."weekly_agendas" ADD CONSTRAINT "weekly_agendas_cinema_id_cinemas_id_fk" FOREIGN KEY ("cinema_id") REFERENCES "cinema"."cinemas"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."agenda_films" ADD CONSTRAINT "agenda_films_agenda_id_weekly_agendas_id_fk" FOREIGN KEY ("agenda_id") REFERENCES "cinema"."weekly_agendas"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."agenda_sessions" ADD CONSTRAINT "agenda_sessions_film_id_agenda_films_id_fk" FOREIGN KEY ("film_id") REFERENCES "cinema"."agenda_films"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."collection_runs" ADD CONSTRAINT "collection_runs_cinema_id_cinemas_id_fk" FOREIGN KEY ("cinema_id") REFERENCES "cinema"."cinemas"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cinema"."collection_quota" ADD CONSTRAINT "collection_quota_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "cinemas_city_name_unique" ON "cinema"."cinemas" USING btree ("city_id", lower("name")) WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "cinemas_city_id_idx" ON "cinema"."cinemas" USING btree ("city_id");
--> statement-breakpoint
CREATE INDEX "cinemas_establishment_id_idx" ON "cinema"."cinemas" USING btree ("establishment_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_agendas_cinema_week_unique" ON "cinema"."weekly_agendas" USING btree ("cinema_id", "week_start") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "weekly_agendas_cinema_id_idx" ON "cinema"."weekly_agendas" USING btree ("cinema_id");
--> statement-breakpoint
CREATE INDEX "agenda_films_agenda_id_idx" ON "cinema"."agenda_films" USING btree ("agenda_id");
--> statement-breakpoint
CREATE INDEX "agenda_sessions_film_date_time_idx" ON "cinema"."agenda_sessions" USING btree ("film_id", "session_date", "start_time");
--> statement-breakpoint
CREATE INDEX "collection_runs_cinema_id_idx" ON "cinema"."collection_runs" USING btree ("cinema_id");
--> statement-breakpoint
CREATE INDEX "collection_runs_status_idx" ON "cinema"."collection_runs" USING btree ("status");
--> statement-breakpoint
CREATE UNIQUE INDEX "collection_quota_city_period_unique" ON "cinema"."collection_quota" USING btree ("city_id", "period_ym");
