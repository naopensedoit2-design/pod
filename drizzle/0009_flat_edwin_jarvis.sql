ALTER TABLE "reviews" ADD COLUMN "video_url" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "media_consent" boolean DEFAULT false NOT NULL;