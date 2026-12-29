import {
  ChartCard,
  MonthlyTrend,
  RankedBars,
} from "@workspace/ui/components/insight-charts"
import { formatCurrency, formatTitleCase } from "@/lib/format"
import { type MonthlySpend, spendByCategory } from "@/lib/project-insights"
import type { ExpenseTableRow } from "@/lib/types"

export function ProjectCharts({
  expenses,
  months,
}: {
  expenses: ExpenseTableRow[]
  months: MonthlySpend[]
}) {
  const categories = spendByCategory(expenses)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Spending by month"
        description="All active projects, last 12 months"
        empty={
          months.every((month) => month.spent === 0) &&
          "Nothing spent in the last 12 months."
        }
      >
        <MonthlyTrend
          label="Spent"
          points={months.map(({ month, spent }) => ({ month, value: spent }))}
          formatValue={formatCurrency}
        />
      </ChartCard>
      <ChartCard
        title="Where the money goes"
        description="Total spent in each category"
        empty={categories.length === 0 && "No expenses recorded yet."}
      >
        <RankedBars
          label="Spent"
          items={categories.map(({ category, spent }) => ({
            name: formatTitleCase(category),
            value: spent,
          }))}
          formatValue={formatCurrency}
        />
      </ChartCard>
    </div>
  )
}
