-- O checkout hospedado passou a ser criado sem `customer` nem `customerData`:
-- o Asaas coleta os dados do pagador na própria página, então o id do cliente
-- é desconhecido no momento da criação da sessão e só chega pelo webhook.
ALTER TABLE "billing"."checkout_sessions" ALTER COLUMN "asaas_customer_id" DROP NOT NULL;
--> statement-breakpoint
-- Com o cliente desconhecido na criação, o casamento por cliente deixou de ser
-- caminho de reconciliação: o índice só custaria escrita.
DROP INDEX IF EXISTS "billing"."checkout_sessions_asaas_customer_id_status_idx";
