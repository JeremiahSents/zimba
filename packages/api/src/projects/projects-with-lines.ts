import {
  type FinancialExpenseRow,
  listFinancialExpenseRowsUseCase,
} from "../receipts/financial-expenses"
import type { WorkspaceContext } from "../shared/workspace-context"
import {
  listArchivedProjectSummariesUseCase,
  listProjectSummariesUseCase,
} from "./read-projects"

/** Every project, archived ones last, with what each budget line has spent. */
export async function listProjectsWithLinesUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">,
  existingRows?: FinancialExpenseRow[]
) {
  const rows = existingRows ?? (await listFinancialExpenseRowsUseCase(ctx))
  const [active, archived] = await Promise.all([
    listProjectSummariesUseCase(ctx, rows),
    listArchivedProjectSummariesUseCase(ctx, rows),
  ])
  const spent = new Map<string, number>()
  for (const row of rows)
    if (row.allocationId)
      spent.set(
        row.allocationId,
        (spent.get(row.allocationId) ?? 0) + row.amountCents
      )
  return [...active, ...archived].map((p) => ({
    id: p.id,
    name: p.name,
    location: p.location,
    status: p.archivedAt ? "archived" : p.status,
    clientName: p.clientName,
    buildingType: p.buildingType,
    landSize: p.landSize,
    lines: p.allocations.map((line) => ({
      id: line.id,
      name: line.name,
      budget: line.budgetCents / 100,
      spent: (spent.get(line.id) ?? 0) / 100,
    })),
    currency: p.currency,
    budget: p.budgetCents / 100,
    spent: p.spentCents / 100,
    startDate: p.startDate?.toISOString() ?? null,
    endDate: p.targetEndDate?.toISOString() ?? null,
  }))
}
