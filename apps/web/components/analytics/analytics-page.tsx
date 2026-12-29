import { Button } from "@workspace/ui/components/button"
import {
  EmptyState,
  EmptyStateCards,
} from "@workspace/ui/components/empty-state"
import { SpendBarChart } from "@/components/dashboard/spend-bar-chart"
import { UtilizationAreaChart } from "@/components/dashboard/utilization-area-chart"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { ExpenseTable } from "@/components/shared/expense-table"
import { StatCard } from "@/components/shared/stat-card"
import { formatCurrency, formatPercent } from "@/lib/format"
import { spendByMonth } from "@/lib/project-insights"
import type { DashboardOverviewData } from "@/lib/types"

export function AnalyticsPage({ data }: { data: DashboardOverviewData }) {
  if (data.projects.length === 0) {
    return (
      <DashboardShell>
        <EmptyState
          title="Nothing to analyse yet"
          description="Budget health, spend trends and project comparisons appear here once you have a project with recorded costs."
          preview={<EmptyStateCards />}
        />
      </DashboardShell>
    )
  }

  const totalBudget = data.projects.reduce(
    (sum, project) => sum + project.budget,
    0
  )
  const totalSpent = data.projects.reduce(
    (sum, project) => sum + project.spent,
    0
  )
  const utilization = totalBudget ? (totalSpent / totalBudget) * 100 : 0

  return (
    <DashboardShell
      title="Spending and budget health"
      description="Compare project spend and review every recorded expense."
      action={
        <Button size="sm" variant="outline">
          Export analytics
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        <StatCard
          label="Portfolio budget"
          value={formatCurrency(totalBudget)}
        />
        <StatCard
          label="Spent to date"
          value={formatCurrency(totalSpent)}
          series={spendByMonth(data.expenses, new Date()).map(
            (month) => month.spent
          )}
        />
        <StatCard label="Budget used" value={formatPercent(utilization)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SpendBarChart data={data.spendChart} />
        </div>
        <UtilizationAreaChart data={data.utilizationChart} />
      </div>

      <ExpenseTable expenses={data.expenses} title="All expenses" />
    </DashboardShell>
  )
}
