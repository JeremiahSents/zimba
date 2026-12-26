import "server-only"

import {
  canManageWorkspace,
  listProjectsWithLinesUseCase,
  readPayrollUseCase,
} from "@workspace/api"
import { getWorkspaceContext } from "../auth/workspace-context"
import { kampalaToday } from "../shared/today"

export type PayrollPageData = Awaited<ReturnType<typeof getPayrollPageData>>

export async function getPayrollPageData(workspaceSlug: string) {
  const ctx = await getWorkspaceContext(workspaceSlug)
  const [payroll, projects] = await Promise.all([
    readPayrollUseCase(ctx),
    listProjectsWithLinesUseCase(ctx),
  ])
  return {
    slug: ctx.slug,
    payroll,
    projects: projects.map(({ id, name, status, currency, lines }) => ({
      id,
      name,
      status,
      currency,
      lines,
    })),
    today: kampalaToday(),
    canEdit: ctx.role !== "viewer",
    canCreateLines: canManageWorkspace(ctx.role),
  }
}
