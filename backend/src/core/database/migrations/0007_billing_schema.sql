CREATE SCHEMA IF NOT EXISTS "billing";
--> statement-breakpoint
CREATE TYPE "billing"."catalog_item_type" AS ENUM('MODULE', 'SERVICE');
--> statement-breakpoint
CREATE TYPE "billing"."subscription_kind" AS ENUM('BASE', 'MODULE');
--> statement-breakpoint
CREATE TYPE "billing"."subscription_status" AS ENUM('ACTIVE', 'GRACE', 'SUSPENDED', 'CANCELED');
--> statement-breakpoint
CREATE TYPE "billing"."billing_type" AS ENUM('CREDIT_CARD', 'PIX');
--> statement-breakpoint
CREATE TYPE "billing"."service_purchase_status" AS ENUM('PENDING_PAYMENT', 'PAID', 'CANCELED');
--> statement-breakpoint
CREATE TABLE "billing"."city_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"monthly_price" numeric(10, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "billing"."catalog_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "billing"."catalog_item_type" NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" varchar(1000),
	"price" numeric(10, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "billing"."asaas_customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"asaas_customer_id" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establishment_id" uuid NOT NULL,
	"kind" "billing"."subscription_kind" NOT NULL,
	"catalog_item_id" uuid,
	"status" "billing"."subscription_status" NOT NULL,
	"billing_type" "billing"."billing_type" NOT NULL,
	"contracted_price" numeric(10, 2) NOT NULL,
	"next_due_date" date,
	"grace_ends_at" date,
	"paid_until" date,
	"asaas_subscription_id" varchar(255) NOT NULL,
	"card_brand" varchar(50),
	"card_last4" varchar(4),
	"canceled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "billing"."service_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establishment_id" uuid NOT NULL,
	"catalog_item_id" uuid NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"billing_type" "billing"."billing_type" NOT NULL,
	"status" "billing"."service_purchase_status" NOT NULL,
	"asaas_payment_id" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing"."city_prices" ADD CONSTRAINT "city_prices_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."asaas_customers" ADD CONSTRAINT "asaas_customers_owner_id_establishment_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "establishment"."establishment_owners"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."subscriptions" ADD CONSTRAINT "subscriptions_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."subscriptions" ADD CONSTRAINT "subscriptions_catalog_item_id_catalog_items_id_fk" FOREIGN KEY ("catalog_item_id") REFERENCES "billing"."catalog_items"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."service_purchases" ADD CONSTRAINT "service_purchases_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."service_purchases" ADD CONSTRAINT "service_purchases_catalog_item_id_catalog_items_id_fk" FOREIGN KEY ("catalog_item_id") REFERENCES "billing"."catalog_items"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "city_prices_city_id_unique" ON "billing"."city_prices" USING btree ("city_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "asaas_customers_owner_id_unique" ON "billing"."asaas_customers" USING btree ("owner_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "asaas_customers_asaas_customer_id_unique" ON "billing"."asaas_customers" USING btree ("asaas_customer_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_asaas_subscription_id_unique" ON "billing"."subscriptions" USING btree ("asaas_subscription_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "service_purchases_asaas_payment_id_unique" ON "billing"."service_purchases" USING btree ("asaas_payment_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_base_active_unique" ON "billing"."subscriptions" USING btree ("establishment_id") WHERE ("kind" = 'BASE' AND "status" <> 'CANCELED');
--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_module_active_unique" ON "billing"."subscriptions" USING btree ("establishment_id", "catalog_item_id") WHERE ("kind" = 'MODULE' AND "status" <> 'CANCELED');
--> statement-breakpoint
CREATE INDEX "subscriptions_establishment_id_idx" ON "billing"."subscriptions" USING btree ("establishment_id");
