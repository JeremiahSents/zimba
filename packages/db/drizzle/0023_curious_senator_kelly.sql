CREATE TABLE "project_supplier" (
	"organization_id" varchar NOT NULL,
	"project_id" varchar NOT NULL,
	"supplier_id" varchar NOT NULL,
	"budget_item_id" varchar NOT NULL,
	CONSTRAINT "project_supplier_organization_id_project_id_supplier_id_budget_item_id_pk" PRIMARY KEY("organization_id","project_id","supplier_id","budget_item_id")
);
--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "entered_by" varchar;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "due_date" timestamp;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "idempotency_key" varchar;--> statement-breakpoint
ALTER TABLE "project_supplier" ADD CONSTRAINT "project_supplier_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_supplier" ADD CONSTRAINT "project_supplier_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_supplier" ADD CONSTRAINT "project_supplier_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_supplier" ADD CONSTRAINT "project_supplier_budget_item_id_budget_item_id_fk" FOREIGN KEY ("budget_item_id") REFERENCES "public"."budget_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_entered_by_user_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "expense_org_idempotency_unique" ON "expense" USING btree ("organization_id","idempotency_key");