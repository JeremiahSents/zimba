DROP INDEX "pay_run_project_period_idx";--> statement-breakpoint
ALTER TABLE "pay_run" ADD COLUMN "salary_worker_id" varchar;--> statement-breakpoint
ALTER TABLE "pay_run" ADD CONSTRAINT "pay_run_salary_worker_id_worker_id_fk" FOREIGN KEY ("salary_worker_id") REFERENCES "public"."worker"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pay_run_project_period_idx" ON "pay_run" USING btree ("project_id","period_type","period_start") WHERE "pay_run"."salary_worker_id" is null;