CREATE TYPE "billing"."checkout_intent" AS ENUM('BASE_SUBSCRIPTION', 'MODULE', 'SERVICE', 'PAYMENT_METHOD_CHANGE');
--> statement-breakpoint
CREATE TYPE "billing"."checkout_session_status" AS ENUM('PENDING', 'PAID', 'FULFILLED', 'CANCELED', 'EXPIRED', 'FAILED');
--> statement-breakpoint
CREATE TABLE "billing"."checkout_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"establishment_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"intent" "billing"."checkout_intent" NOT NULL,
	"catalog_item_id" uuid,
	"replaces_subscription_id" uuid,
	"amount" numeric(10, 2) NOT NULL,
	"asaas_customer_id" varchar(255) NOT NULL,
	"asaas_checkout_id" varchar(255),
	"checkout_url" varchar(2048),
	"status" "billing"."checkout_session_status" NOT NULL,
	"split_snapshot" jsonb,
	"asaas_subscription_id" varchar(255),
	"asaas_payment_id" varchar(255),
	"expires_at" timestamp with time zone NOT NULL,
	"fulfilled_at" timestamp with time zone,
	"failure_reason" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "billing"."checkout_sessions" ADD CONSTRAINT "checkout_sessions_owner_id_establishment_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "establishment"."establishment_owners"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."checkout_sessions" ADD CONSTRAINT "checkout_sessions_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."checkout_sessions" ADD CONSTRAINT "checkout_sessions_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."checkout_sessions" ADD CONSTRAINT "checkout_sessions_catalog_item_id_catalog_items_id_fk" FOREIGN KEY ("catalog_item_id") REFERENCES "billing"."catalog_items"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."checkout_sessions" ADD CONSTRAINT "checkout_sessions_replaces_subscription_id_subscriptions_id_fk" FOREIGN KEY ("replaces_subscription_id") REFERENCES "billing"."subscriptions"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "checkout_sessions_asaas_checkout_id_unique" ON "billing"."checkout_sessions" USING btree ("asaas_checkout_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "checkout_sessions_open_intent_unique" ON "billing"."checkout_sessions" USING btree ("establishment_id","intent",COALESCE("catalog_item_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "status" IN ('PENDING', 'PAID');
--> statement-breakpoint
CREATE INDEX "checkout_sessions_asaas_customer_id_status_idx" ON "billing"."checkout_sessions" USING btree ("asaas_customer_id","status");
--> statement-breakpoint
CREATE INDEX "checkout_sessions_status_expires_at_idx" ON "billing"."checkout_sessions" USING btree ("status","expires_at");
