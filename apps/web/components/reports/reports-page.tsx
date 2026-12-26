import {
  BarChartIcon,
  CheckmarkCircle02Icon,
  FileCheckIcon,
} from "@hugeicons/core-free-icons"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import { ReportBuilder } from "@/components/reports/report-builder"
import { ReportSummary } from "@/components/reports/report-summary"
import { ReportsTable } from "@/components/reports/reports-table"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { StatCard } from "@/components/shared/stat-card"
import type { ReportsPageData } from "@/core/reports/service"
import { formatPercent } from "@/lib/format"

export function ReportsPage({ data }: { data: ReportsPageData }) {
  const { projects, selection, report } = data
  if (!selection || !report) {
    return (
      <DashboardShell>
        <EmptyState
          title="No reports yet"
          description="Once projects have budgets and receipts, you can summarise performance here and download a report per project."
          preview={<EmptyStateRows />}
        />
      </DashboardShell>
    )
  }

  const average = Math.round(
    projects.reduce((sum, project) => sum + project.pct, 0) / projects.length
  )
  const onTrack = projects.filter((project) => project.pct < 80).length

  return (
    <DashboardShell>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Budget utilization"
          value={formatPercent(average)}
          detail="Average across projects"
          icon={BarChartIcon}
          tone="bg-emerald-500/10 text-emerald-600"
        />
        <StatCard
          label="Projects on track"
          value={`${onTrack} of ${projects.length}`}
          detail="Below risk threshold"
          icon={CheckmarkCircle02Icon}
          tone="bg-blue-500/10 text-blue-600"
        />
        <StatCard
          label="Reports ready"
          value={String(projects.length)}
          detail="One per project, for any period"
          icon={FileCheckIcon}
        />
      </div>
      <section className="rounded-xl border border-border bg-card shadow-xs">
        <ReportBuilder
          slug={data.slug}
          today={data.today}
          projects={projects}
          selection={selection}
        />
        <ReportSummary report={report} />
      </section>
      <ReportsTable
        projects={projects}
        selectedId={selection.projectId}
        title="Project reports"
      />
    </DashboardShell>
  )
}
