import { listFinancialExpenseRowsUseCase } from "../receipts/financial-expenses"
import type { WorkspaceContext } from "../shared/workspace-context"
import {
  listAllProjectsWithAllocations,
  toProjectsWithLines,
} from "./project-financials"

/** Every project, archived ones last, with what each budget line has spent. */
export async function listProjectsWithLinesUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">
) {
  const [{ projects, allocations }, expenseRows] = await Promise.all([
    listAllProjectsWithAllocations(ctx),
    listFinancialExpenseRowsUseCase(ctx),
  ])
  return toProjectsWithLines(projects, allocations, expenseRows)
}
