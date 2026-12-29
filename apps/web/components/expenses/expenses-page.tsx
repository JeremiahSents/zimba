import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { DashboardShell } from "@/components/shared/dashboard-shell"
import { ExpenseTable } from "@/components/shared/expense-table"
import { StatCard } from "@/components/shared/stat-card"
import { formatCurrency } from "@/lib/format"
import { spendByMonth } from "@/lib/project-insights"
import type { DashboardOverviewData } from "@/lib/types"

const expenseFilters = ["All expenses", "This week", "Labour", "Materials"]

export function ExpensesPage({ data }: { data: DashboardOverviewData }) {
  const months = spendByMonth(data.expenses, new Date()).map(
    (month) => month.spent
  )
  const largestExpense = Math.max(
    0,
    ...data.expenses.map((expense) => expense.amount)
  )
  const outstanding = data.expenses.reduce(
    (total, expense) =>
      total +
      (expense.status === "Full"
        ? 0
        : (expense.outstanding_amount ?? expense.amount)),
    0
  )

  return (
    <DashboardShell>
      <div className="min-w-0">
        <Tabs defaultValue={expenseFilters[0]} className="min-w-0">
          <div className="overflow-x-auto">
            <TabsList className="min-w-max">
              {expenseFilters.map((filter) => (
                <TabsTrigger key={filter} value={filter}>
                  {filter}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        <StatCard
          detail="Current period"
          label="This month"
          value={formatCurrency(months.at(-1) ?? 0)}
          series={months}
        />
        <StatCard
          detail="Needs attention"
          label="Pending approval"
          value={formatCurrency(outstanding)}
        />
        <StatCard
          detail="Largest logged item"
          label="Largest item"
          value={formatCurrency(largestExpense)}
        />
      </div>
      <ExpenseTable expenses={data.expenses} title="Recent expenses" />
    </DashboardShell>
  )
}
