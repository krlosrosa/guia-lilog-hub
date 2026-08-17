CREATE SCHEMA IF NOT EXISTS "assistant";
--> statement-breakpoint
CREATE TYPE "assistant"."messaging_channel_provider" AS ENUM('LOCAL_TEST', 'META_CLOUD', 'EVOLUTION', 'OTHER');
--> statement-breakpoint
CREATE TYPE "assistant"."assistant_conversation_status" AS ENUM('ACTIVE', 'EXPIRED');
--> statement-breakpoint
CREATE TYPE "assistant"."assistant_message_role" AS ENUM('USER', 'ASSISTANT');
--> statement-breakpoint
CREATE TABLE "assistant"."messaging_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"provider" "assistant"."messaging_channel_provider" NOT NULL,
	"external_id" varchar(255) NOT NULL,
	"credentials" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "messaging_channels_city_id_unique" UNIQUE("city_id"),
	CONSTRAINT "messaging_channels_external_id_unique" UNIQUE("external_id")
);
--> statement-breakpoint
CREATE TABLE "assistant"."assistant_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"channel_id" uuid,
	"sender_ref" varchar(255) NOT NULL,
	"status" "assistant"."assistant_conversation_status" DEFAULT 'ACTIVE' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant"."assistant_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "assistant"."assistant_message_role" NOT NULL,
	"text" text NOT NULL,
	"suggested_establishment_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_fallback" boolean DEFAULT false NOT NULL,
	"provider_message_id" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assistant"."messaging_channels" ADD CONSTRAINT "messaging_channels_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "assistant"."assistant_conversations" ADD CONSTRAINT "assistant_conversations_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "geo"."cities"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "assistant"."assistant_conversations" ADD CONSTRAINT "assistant_conversations_channel_id_messaging_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "assistant"."messaging_channels"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "assistant"."assistant_messages" ADD CONSTRAINT "assistant_messages_conversation_id_assistant_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "assistant"."assistant_conversations"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "assistant_conversations_channel_sender_idx" ON "assistant"."assistant_conversations" USING btree ("channel_id", "sender_ref");
--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_messages_provider_message_id_unique" ON "assistant"."assistant_messages" USING btree ("provider_message_id") WHERE "provider_message_id" IS NOT NULL;
