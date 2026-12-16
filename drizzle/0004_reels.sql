ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "plan_videos_per_week" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_posts" ADD COLUMN IF NOT EXISTS "format" text DEFAULT 'image' NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_posts" ADD COLUMN IF NOT EXISTS "video_url" text;
