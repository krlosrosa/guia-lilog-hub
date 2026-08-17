CREATE TYPE "billing"."invoice_status" AS ENUM('PENDING', 'CONFIRMED', 'RECEIVED', 'OVERDUE', 'REFUNDED', 'CANCELED');
--> statement-breakpoint
CREATE TYPE "billing"."commission_status" AS ENUM('PENDING', 'SETTLED', 'REVERSED');
--> statement-breakpoint
CREATE TYPE "billing"."webhook_event_status" AS ENUM('RECEIVED', 'PROCESSED', 'FAILED');
--> statement-breakpoint
CREATE TABLE "billing"."invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asaas_payment_id" varchar(255) NOT NULL,
	"subscription_id" uuid,
	"service_purchase_id" uuid,
	"establishment_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"billing_type" "billing"."billing_type" NOT NULL,
	"status" "billing"."invoice_status" NOT NULL,
	"due_date" date NOT NULL,
	"paid_at" timestamp with time zone,
	"invoice_url" varchar(2048),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."commissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"establishment_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"rate" numeric(5, 2) NOT NULL,
	"base_amount" numeric(10, 2) NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"status" "billing"."commission_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing"."webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asaas_event_id" varchar(255) NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "billing"."webhook_event_status" NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing"."invoices" ADD CONSTRAINT "invoices_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "billing"."subscriptions"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."invoices" ADD CONSTRAINT "invoices_service_purchase_id_service_purchases_id_fk" FOREIGN KEY ("service_purchase_id") REFERENCES "billing"."service_purchases"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."invoices" ADD CONSTRAINT "invoices_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."invoices" ADD CONSTRAINT "invoices_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."commissions" ADD CONSTRAINT "commissions_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "billing"."invoices"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."commissions" ADD CONSTRAINT "commissions_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."commissions" ADD CONSTRAINT "commissions_establishment_id_establishments_id_fk" FOREIGN KEY ("establishment_id") REFERENCES "establishment"."establishments"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "billing"."commissions" ADD CONSTRAINT "commissions_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_asaas_payment_id_unique" ON "billing"."invoices" USING btree ("asaas_payment_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "commissions_invoice_id_unique" ON "billing"."commissions" USING btree ("invoice_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "webhook_events_asaas_event_id_unique" ON "billing"."webhook_events" USING btree ("asaas_event_id");
--> statement-breakpoint
CREATE INDEX "invoices_establishment_id_due_date_idx" ON "billing"."invoices" USING btree ("establishment_id", "due_date");
--> statement-breakpoint
CREATE INDEX "commissions_franchisee_id_created_at_idx" ON "billing"."commissions" USING btree ("franchisee_id", "created_at");
