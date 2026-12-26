import { db } from "@workspace/db"

import {
  findActiveProjectForOrganization,
  listAllocationsForOrganization,
  listAllocationsForProject,
  listArchivedProjectsForOrganization,
  listProjectsForOrganization,
} from "@workspace/db/projects"
import { listFinancialExpenseRowsUseCase } from "../receipts/financial-expenses"
import type { WorkspaceContext } from "../shared/workspace-context"
import {
  type ProjectFinancialSummary,
  withProjectFinancials,
} from "./project-financials"

export async function listProjectSummariesUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">
): Promise<ProjectFinancialSummary[]> {
  const [projects, allocations, expenseRows] = await Promise.all([
    listProjectsForOrganization(db, ctx.organizationId),
    listAllocationsForOrganization(db, ctx.organizationId),
    listFinancialExpenseRowsUseCase(ctx),
  ])
  return withProjectFinancials(projects, allocations, expenseRows)
}

export async function listArchivedProjectSummariesUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">
): Promise<ProjectFinancialSummary[]> {
  const [projects, allocations, expenseRows] = await Promise.all([
    listArchivedProjectsForOrganization(db, ctx.organizationId),
    listAllocationsForOrganization(db, ctx.organizationId),
    listFinancialExpenseRowsUseCase(ctx),
  ])
  return withProjectFinancials(projects, allocations, expenseRows)
}

export async function getProjectSummaryUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">,
  projectId: string
): Promise<ProjectFinancialSummary | null> {
  const [project] = await findActiveProjectForOrganization(
    db,
    ctx.organizationId,
    projectId
  )
  if (!project) return null
  const [allocations, expenseRows] = await Promise.all([
    listAllocationsForProject(db, ctx.organizationId, projectId),
    listFinancialExpenseRowsUseCase(ctx),
  ])
  const [summary] = withProjectFinancials([project], allocations, expenseRows)
  return summary ?? null
}
