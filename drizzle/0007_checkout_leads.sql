CREATE TABLE "checkout_leads" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"client_id" uuid,
	"email" text NOT NULL,
	"first_name" text DEFAULT '' NOT NULL,
	"items" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reminder1_at" timestamp with time zone,
	"reminder2_at" timestamp with time zone,
	"stopped_at" timestamp with time zone,
	CONSTRAINT "checkout_leads_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE INDEX "checkout_leads_email_idx" ON "checkout_leads" USING btree ("email");--> statement-breakpoint
CREATE INDEX "checkout_leads_client_idx" ON "checkout_leads" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "checkout_leads_updated_idx" ON "checkout_leads" USING btree ("updated_at");