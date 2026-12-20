import { and, eq } from "drizzle-orm"
import type { DatabaseExecutor } from "../shared/executor"
import { project_supplier } from "./schema"
export function listAssignments(db: DatabaseExecutor, organizationId: string) {
  return db
    .select()
    .from(project_supplier)
    .where(eq(project_supplier.organizationId, organizationId))
}
export async function setAssignments(
  db: DatabaseExecutor,
  organizationId: string,
  projectId: string,
  supplierId: string,
  lineIds: string[]
) {
  await db
    .delete(project_supplier)
    .where(
      and(
        eq(project_supplier.organizationId, organizationId),
        eq(project_supplier.projectId, projectId),
        eq(project_supplier.supplierId, supplierId)
      )
    )
  if (lineIds.length)
    await db.insert(project_supplier).values(
      lineIds.map((budgetItemId) => ({
        organizationId,
        projectId,
        supplierId,
        budgetItemId,
      }))
    )
}
