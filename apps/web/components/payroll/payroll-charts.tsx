"use client"

import type { WagePeriod } from "@workspace/api/schemas"
import {
  ChartCard,
  MonthlyTrend,
  RankedBars,
} from "@workspace/ui/components/insight-charts"
import { usePayroll } from "@/components/payroll/payroll-context"
import { formatCurrency, formatTitleCase } from "@/lib/format"
import { lastTwelveMonths } from "@/lib/months"

const sum = (periods: WagePeriod[]) =>
  periods.reduce((total, period) => total + period.amount, 0)

/** Wages already paid, by the month the work was done in and by project. */
export function PayrollCharts({ periods }: { periods: WagePeriod[] }) {
  const { projects, today } = usePayroll()
  const months = lastTwelveMonths(new Date(`${today}T00:00:00Z`))
  const paid = periods.filter(
    (period) =>
      period.status === "paid" && months.includes(period.periodEnd.slice(0, 7))
  )
  const byProject = projects
    .map((project) => ({
      name: formatTitleCase(project.name),
      value: sum(paid.filter((period) => period.projectId === project.id)),
    }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)
  const empty =
    paid.length === 0 && "Wages show up here once you pay your first run."

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Wages paid"
        description="By month worked, last 12 months"
        empty={empty}
      >
        <MonthlyTrend
          label="Paid"
          points={months.map((month) => ({
            month,
            value: sum(
              paid.filter((period) => period.periodEnd.startsWith(month))
            ),
          }))}
          formatValue={formatCurrency}
        />
      </ChartCard>
      <ChartCard
        title="Wages by project"
        description="Paid in the last 12 months"
        empty={empty}
      >
        <RankedBars
          label="Paid"
          items={byProject}
          formatValue={formatCurrency}
        />
      </ChartCard>
    </div>
  )
}
