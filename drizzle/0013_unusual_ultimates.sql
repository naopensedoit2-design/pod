CREATE TABLE "pix_charges" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"key" text NOT NULL,
	"mp_order_id" text,
	"mp_payment_id" text,
	"amount_cents" integer NOT NULL,
	"code" text,
	"status" text DEFAULT 'creating' NOT NULL,
	"expires_at" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pix_charges_key_unique" UNIQUE("key"),
	CONSTRAINT "pix_charges_mp_order_id_unique" UNIQUE("mp_order_id")
);
--> statement-breakpoint
ALTER TABLE "pix_charges" ADD CONSTRAINT "pix_charges_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pix_charges_order_idx" ON "pix_charges" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "pix_charges_status_idx" ON "pix_charges" USING btree ("status","created_at");