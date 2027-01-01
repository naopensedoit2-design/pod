CREATE TABLE "pressa" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"frozen_at" timestamp with time zone,
	"frozen_cents" integer,
	"order_id" integer,
	"closed_at" timestamp with time zone,
	CONSTRAINT "pressa_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "pressa_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "pressa_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "pressa_expired_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pressa" ADD CONSTRAINT "pressa_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pressa_started_idx" ON "pressa" USING btree ("started_at");