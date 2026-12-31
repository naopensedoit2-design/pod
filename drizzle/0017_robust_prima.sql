ALTER TABLE "orders" ADD COLUMN "shipments" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shipments_at" timestamp with time zone;