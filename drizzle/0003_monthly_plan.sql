ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "brand" jsonb;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_active" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_posts_per_week" integer DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_time" text DEFAULT '10:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_networks" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_auto_approve" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_error" text;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_started_at" timestamp with time zone;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "plan_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"pillar" text DEFAULT '' NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"image_idea" text DEFAULT '' NOT NULL,
	"design" jsonb,
	"visual_status" text DEFAULT 'pending' NOT NULL,
	"visual_error" text,
	"visual_attempts" integer DEFAULT 0 NOT NULL,
	"visual_started_at" timestamp with time zone,
	"hero_url" text,
	"image_url" text,
	"networks" jsonb DEFAULT '["facebook","instagram"]'::jsonb NOT NULL,
	"results" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_posts_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plan_posts_business_idx" ON "plan_posts" USING btree ("business_id","scheduled_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plan_posts_due_idx" ON "plan_posts" USING btree ("status","scheduled_at");
