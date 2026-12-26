DROP INDEX "pay_run_project_period_idx";--> statement-breakpoint
ALTER TABLE "pay_run" ADD COLUMN "period_type" varchar DEFAULT 'weekly' NOT NULL;--> statement-breakpoint
ALTER TABLE "worker" ADD COLUMN "budget_item_id" varchar;--> statement-breakpoint
ALTER TABLE "worker" ADD CONSTRAINT "worker_budget_item_id_budget_item_id_fk" FOREIGN KEY ("budget_item_id") REFERENCES "public"."budget_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pay_run_project_period_idx" ON "pay_run" USING btree ("project_id","period_type","period_start");