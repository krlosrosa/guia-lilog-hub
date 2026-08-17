ALTER TABLE "franchise"."franchisees" ADD COLUMN "asaas_wallet_id" varchar(36);--> statement-breakpoint
CREATE UNIQUE INDEX "franchisees_asaas_wallet_id_unique" ON "franchise"."franchisees" USING btree ("asaas_wallet_id");
