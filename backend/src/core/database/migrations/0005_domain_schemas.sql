CREATE SCHEMA IF NOT EXISTS "identity";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "geo";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "franchise";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "establishment";
--> statement-breakpoint
ALTER TYPE "app"."user_role" SET SCHEMA "identity";
--> statement-breakpoint
ALTER TYPE "app"."auth_provider" SET SCHEMA "identity";
--> statement-breakpoint
ALTER TABLE "app"."users" SET SCHEMA "identity";
--> statement-breakpoint
ALTER TABLE "app"."cities" SET SCHEMA "geo";
--> statement-breakpoint
ALTER TABLE "app"."franchisees" SET SCHEMA "franchise";
--> statement-breakpoint
ALTER TABLE "app"."franchisee_cities" SET SCHEMA "franchise";
--> statement-breakpoint
ALTER TABLE "app"."establishment_owners" SET SCHEMA "establishment";
--> statement-breakpoint
ALTER TYPE "app"."establishment_category" SET SCHEMA "establishment";
--> statement-breakpoint
ALTER TABLE "app"."establishments" SET SCHEMA "establishment";
--> statement-breakpoint
ALTER TABLE "app"."establishment_photos" SET SCHEMA "establishment";
