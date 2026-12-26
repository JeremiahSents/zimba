import { db } from "@workspace/db"
import {
  listAllocationsForOrganization,
  listArchivedProjectsForOrganization,
  listProjectsForOrganization,
} from "@workspace/db/projects"
import type { FinancialExpenseRow } from "../receipts/financial-expenses"
import { groupBy } from "../shared/group-by"
import type { WorkspaceContext } from "../shared/workspace-context"

type ProjectRow = Awaited<
  ReturnType<typeof listProjectsForOrganization>
>[number]
type AllocationRow = Awaited<
  ReturnType<typeof listAllocationsForOrganization>
>[number]

export type ProjectFinancialSummary = ProjectRow & {
  allocations: AllocationRow[]
  budgetCents: number
  spentCents: number
  remainingCents: number
}

export async function listAllProjectsWithAllocations(
  ctx: Pick<WorkspaceContext, "organizationId">
) {
  const [active, archived, allocations] = await Promise.all([
    listProjectsForOrganization(db, ctx.organizationId),
    listArchivedProjectsForOrganization(db, ctx.organizationId),
    listAllocationsForOrganization(db, ctx.organizationId),
  ])
  return { projects: [...active, ...archived], allocations }
}

export function withProjectFinancials(
  projects: ProjectRow[],
  allocations: AllocationRow[],
  expenseRows: FinancialExpenseRow[]
): ProjectFinancialSummary[] {
  const allocationsByProjectId = groupBy(allocations, (item) => item.projectId)
  const spentByProjectId = sumSpendBy(expenseRows, "projectId")
  return projects.map((project) => {
    const projectAllocations = allocationsByProjectId.get(project.id) ?? []
    const budgetCents = projectAllocations.reduce(
      (sum, item) => sum + item.budgetCents,
      0
    )
    const spentCents = spentByProjectId.get(project.id) ?? 0
    return {
      ...project,
      allocations: projectAllocations,
      budgetCents,
      spentCents,
      remainingCents: budgetCents - spentCents,
    }
  })
}

export function toProjectsWithLines(
  projects: ProjectRow[],
  allocations: AllocationRow[],
  expenseRows: FinancialExpenseRow[]
) {
  const spentByAllocationId = sumSpendBy(expenseRows, "allocationId")
  return withProjectFinancials(projects, allocations, expenseRows).map((p) => ({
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
      spent: (spentByAllocationId.get(line.id) ?? 0) / 100,
    })),
    currency: p.currency,
    budget: p.budgetCents / 100,
    spent: p.spentCents / 100,
    startDate: p.startDate?.toISOString() ?? null,
    endDate: p.targetEndDate?.toISOString() ?? null,
  }))
}

function sumSpendBy(
  expenseRows: FinancialExpenseRow[],
  key: "projectId" | "allocationId"
) {
  const spent = new Map<string, number>()
  for (const row of expenseRows) {
    const id = row[key]
    if (id) spent.set(id, (spent.get(id) ?? 0) + row.amountCents)
  }
  return spent
}
