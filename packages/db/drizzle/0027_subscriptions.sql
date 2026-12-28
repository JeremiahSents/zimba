CREATE TABLE "subscription" (
	"organization_id" varchar PRIMARY KEY NOT NULL,
	"pricing_model" varchar NOT NULL,
	"amount_cents" bigint NOT NULL,
	"currency" varchar DEFAULT 'UGX' NOT NULL,
	"billing_interval" varchar NOT NULL,
	"next_billing_date" date NOT NULL,
	"billing_day" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_invoice" (
	"id" varchar PRIMARY KEY NOT NULL,
	"organization_id" varchar,
	"organization_name" varchar NOT NULL,
	"pricing_model" varchar NOT NULL,
	"unit_amount_cents" bigint NOT NULL,
	"project_count" integer,
	"amount_cents" bigint NOT NULL,
	"currency" varchar NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"due_date" date NOT NULL,
	"status" varchar DEFAULT 'open' NOT NULL,
	"paid_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_payment" (
	"id" varchar PRIMARY KEY NOT NULL,
	"invoice_id" varchar NOT NULL,
	"method" varchar NOT NULL,
	"reference" varchar NOT NULL,
	"amount_cents" bigint NOT NULL,
	"currency" varchar NOT NULL,
	"phone" varchar,
	"status" varchar NOT NULL,
	"provider_transaction_id" varchar,
	"note" text,
	"created_by" text,
	"settled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_payment_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_invoice" ADD CONSTRAINT "subscription_invoice_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_invoice_id_subscription_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."subscription_invoice"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscription_next_billing_idx" ON "subscription" USING btree ("next_billing_date");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_invoice_org_period_unique" ON "subscription_invoice" USING btree ("organization_id","period_end");--> statement-breakpoint
CREATE INDEX "subscription_invoice_status_due_idx" ON "subscription_invoice" USING btree ("status","due_date");--> statement-breakpoint
CREATE INDEX "subscription_payment_invoice_idx" ON "subscription_payment" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "subscription_payment_status_idx" ON "subscription_payment" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_payment_one_pending_unique" ON "subscription_payment" USING btree ("invoice_id") WHERE "subscription_payment"."status" = 'pending';