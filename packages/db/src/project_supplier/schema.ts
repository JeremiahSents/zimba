import { pgTable, primaryKey, varchar } from "drizzle-orm/pg-core"
import { organization } from "../organizations/schema"
import { budgetItem, project } from "../projects/schema"
import { supplier } from "../suppliers/schema"

export const project_supplier = pgTable(
  "project_supplier",
  {
    organizationId: varchar("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: varchar("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    supplierId: varchar("supplier_id")
      .notNull()
      .references(() => supplier.id, { onDelete: "cascade" }),
    budgetItemId: varchar("budget_item_id")
      .notNull()
      .references(() => budgetItem.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({
      columns: [t.organizationId, t.projectId, t.supplierId, t.budgetItemId],
    }),
  ]
)
