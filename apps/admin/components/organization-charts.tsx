"use client"

import type { OrganizationMonth, OrganizationOverview } from "@workspace/api"
import {
  ChartCard,
  MonthlyTrend,
  RankedBars,
} from "@workspace/ui/components/insight-charts"
import { formatCompactCurrency } from "@/lib/format-currency"

const formatValue = (value: number) => formatCompactCurrency(value)

export function OrganizationCharts({
  organizations,
  months,
}: {
  organizations: OrganizationOverview[]
  months: OrganizationMonth[]
}) {
  const busiest = organizations
    .filter((row) => row.spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents)
    .slice(0, 6)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Busiest organizations"
        description="Most spending recorded in the last 30 days"
        empty={
          busiest.length === 0 &&
          "No organization recorded spending in the last 30 days."
        }
      >
        <RankedBars
          label="Spent"
          items={busiest.map((row) => ({
            name: row.name,
            value: row.spentCents,
          }))}
          formatValue={formatValue}
        />
      </ChartCard>
      <ChartCard
        title="Spending recorded"
        description="All organizations together, last 12 months"
        empty={
          months.every((month) => month.spentCents === 0) &&
          "No spending recorded in the last 12 months."
        }
      >
        <MonthlyTrend
          label="Spent"
          points={months.map(({ month, spentCents }) => ({
            month,
            value: spentCents,
          }))}
          formatValue={formatValue}
        />
      </ChartCard>
    </div>
  )
}
