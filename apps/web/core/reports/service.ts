import "server-only"

import { readProjectReportUseCase } from "@workspace/api"
import { getWorkspaceContext } from "../auth/workspace-context"
import { getProjectsList } from "../projects/service"
import { kampalaToday } from "../shared/today"
import { type ReportSearch, reportSelection } from "./selection"

export type ReportsPageData = Awaited<ReturnType<typeof getReportsPageData>>

export async function getReportsPageData(
  workspaceSlug: string,
  search: ReportSearch
) {
  const [ctx, projects] = await Promise.all([
    getWorkspaceContext(workspaceSlug),
    getProjectsList(),
  ])
  const today = kampalaToday()
  const selection = reportSelection(search, projects, today)
  const report = selection
    ? await readProjectReportUseCase(ctx, {
        projectId: selection.projectId,
        from: selection.from,
        to: selection.to,
        sections: ["payroll"],
      })
    : null
  return { slug: ctx.slug, projects, today, selection, report }
}
