CREATE SCHEMA IF NOT EXISTS "marketing";
--> statement-breakpoint
CREATE TYPE "marketing"."campaign_status" AS ENUM('DRAFT', 'GENERATED');
--> statement-breakpoint
CREATE TYPE "marketing"."onboarding_session_status" AS ENUM('IN_PROGRESS', 'READY', 'CONFIRMED', 'ABANDONED');
--> statement-breakpoint
CREATE TYPE "marketing"."post_type" AS ENUM('FEED', 'STORIES', 'REELS');
--> statement-breakpoint
CREATE TYPE "marketing"."image_status" AS ENUM('PENDING', 'READY', 'FAILED');
--> statement-breakpoint
CREATE TABLE "marketing"."agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"description" varchar(1000) NOT NULL,
	"icon" varchar(64) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "marketing"."agent_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"instructions" text NOT NULL,
	"interview_policy" jsonb NOT NULL,
	"output_schema" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."global_instructions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" integer NOT NULL,
	"content" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."brand_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"palette" jsonb NOT NULL,
	"brand_name" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"agent_version_id" uuid NOT NULL,
	"title" varchar(255) NOT NULL,
	"concept" varchar(2000),
	"status" "marketing"."campaign_status" DEFAULT 'DRAFT' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "marketing"."onboarding_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"agent_version_id" uuid NOT NULL,
	"campaign_id" uuid,
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"direct_instruction" varchar(2000),
	"status" "marketing"."onboarding_session_status" DEFAULT 'IN_PROGRESS' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."usage_quota" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"period_ym" varchar(7) NOT NULL,
	"ai_calls_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"franchisee_id" uuid NOT NULL,
	"type" "marketing"."post_type" NOT NULL,
	"payload" jsonb NOT NULL,
	"image_status" "marketing"."image_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "marketing"."post_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing"."post_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"storage_key" varchar(512) NOT NULL,
	"aspect_ratio" varchar(8) NOT NULL,
	"variation_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "marketing"."agent_versions" ADD CONSTRAINT "agent_versions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "marketing"."agents"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."brand_profiles" ADD CONSTRAINT "brand_profiles_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."campaigns" ADD CONSTRAINT "campaigns_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."campaigns" ADD CONSTRAINT "campaigns_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "marketing"."agents"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."campaigns" ADD CONSTRAINT "campaigns_agent_version_id_agent_versions_id_fk" FOREIGN KEY ("agent_version_id") REFERENCES "marketing"."agent_versions"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."onboarding_sessions" ADD CONSTRAINT "onboarding_sessions_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."onboarding_sessions" ADD CONSTRAINT "onboarding_sessions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "marketing"."agents"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."onboarding_sessions" ADD CONSTRAINT "onboarding_sessions_agent_version_id_agent_versions_id_fk" FOREIGN KEY ("agent_version_id") REFERENCES "marketing"."agent_versions"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."onboarding_sessions" ADD CONSTRAINT "onboarding_sessions_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "marketing"."campaigns"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."usage_quota" ADD CONSTRAINT "usage_quota_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."posts" ADD CONSTRAINT "posts_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "marketing"."campaigns"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."posts" ADD CONSTRAINT "posts_franchisee_id_franchisees_id_fk" FOREIGN KEY ("franchisee_id") REFERENCES "franchise"."franchisees"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."post_versions" ADD CONSTRAINT "post_versions_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "marketing"."posts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "marketing"."post_images" ADD CONSTRAINT "post_images_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "marketing"."posts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_agents_key_unique" ON "marketing"."agents" USING btree ("key");
--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_agent_versions_agent_version_unique" ON "marketing"."agent_versions" USING btree ("agent_id","version");
--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_global_instructions_version_unique" ON "marketing"."global_instructions" USING btree ("version");
--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_brand_profiles_franchisee_unique" ON "marketing"."brand_profiles" USING btree ("franchisee_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_usage_quota_franchisee_period_unique" ON "marketing"."usage_quota" USING btree ("franchisee_id","period_ym");
