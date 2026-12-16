ALTER TABLE "businesses" ADD COLUMN "meta_user_token_enc" text;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "meta_user_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "ad_accounts" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "ad_account_id" text;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_daily_budget" real DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_days" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_country" text DEFAULT 'BG' NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_age_min" integer DEFAULT 21 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "boost_age_max" integer DEFAULT 60 NOT NULL;