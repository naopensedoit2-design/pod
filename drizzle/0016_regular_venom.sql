CREATE TABLE "buyer_blocks" (
	"key" text PRIMARY KEY NOT NULL,
	"order_number" integer,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
