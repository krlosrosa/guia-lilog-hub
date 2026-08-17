ALTER TYPE "app"."user_role" ADD VALUE 'FRANCHISEE';--> statement-breakpoint
CREATE TABLE "app"."franchisees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"commission_rate" numeric(5, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "franchisees_commission_rate_check" CHECK ("commission_rate" >= 0 AND "commission_rate" <= 100)
);--> statement-breakpoint
CREATE TABLE "app"."franchisee_cities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "app"."franchisees" ADD CONSTRAINT "franchisees_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."franchisee_cities" ADD CONSTRAINT "franchisee_cities_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "app"."franchisees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."franchisee_cities" ADD CONSTRAINT "franchisee_cities_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "app"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "franchisees_user_id_unique" ON "app"."franchisees" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "franchisee_cities_franchisee_city_unique" ON "app"."franchisee_cities" USING btree ("franchisee_id","city_id");--> statement-breakpoint
CREATE INDEX "franchisee_cities_city_id_idx" ON "app"."franchisee_cities" USING btree ("city_id");
