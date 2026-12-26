import {
  projectReportInputSchema,
  type ReportPeriod,
  reportPeriods,
  reportRange,
} from "@workspace/api/schemas"

export type ReportSearch = {
  project?: string
  period?: string
  from?: string
  to?: string
}

/** What the reports URL asks for, falling back to the first project this month. */
export function reportSelection(
  search: ReportSearch,
  projects: { id: string }[],
  today: string
) {
  const project = projects.find((p) => p.id === search.project) ?? projects[0]
  if (!project) return null
  const chosen = { projectId: project.id, sections: ["payroll"] }
  const custom = projectReportInputSchema.safeParse({
    ...chosen,
    from: search.from,
    to: search.to,
  })
  if (search.period === "custom" && custom.success) {
    const { from, to } = custom.data
    return { projectId: project.id, period: "custom" as ReportPeriod, from, to }
  }
  const preset = reportPeriods.find((p) => p.key === search.period)?.key
  const period = preset && preset !== "custom" ? preset : "month"
  return {
    projectId: project.id,
    period: period as ReportPeriod,
    ...reportRange(period, today),
  }
}
export type ReportSelection = NonNullable<ReturnType<typeof reportSelection>>
