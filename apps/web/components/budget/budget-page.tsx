import {
  AnalyticsUpIcon,
  MoneyBag02Icon,
  Wallet02Icon,
  WalletAdd01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Progress } from "@workspace/ui/components/progress"
import { ProjectBudgetTable } from "@/components/budget/project-budget-table"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { StatCard } from "@/components/shared/stat-card"
import { formatCurrency, formatPercent } from "@/lib/format"
import { spendByMonth } from "@/lib/project-insights"
import type { DashboardOverviewData } from "@/lib/types"

export function BudgetPage({ data }: { data: DashboardOverviewData }) {
  const totalBudget = data.projects.reduce(
    (sum, project) => sum + project.budget,
    0
  )
  const totalSpent = data.projects.reduce(
    (sum, project) => sum + project.spent,
    0
  )
  const remaining = totalBudget - totalSpent
  const utilization = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0

  const stats = [
    {
      label: "Overall budget",
      value: formatCurrency(totalBudget),
      detail: `Across ${data.projects.length} active projects`,
      icon: Wallet02Icon,
    },
    {
      label: "Spent to date",
      value: formatCurrency(totalSpent),
      detail: `${formatPercent(utilization)} of the total allocation`,
      icon: AnalyticsUpIcon,
      series: spendByMonth(data.expenses, new Date()).map(
        (month) => month.spent
      ),
    },
    {
      label: "Available balance",
      value: formatCurrency(remaining),
      detail: "Remaining across all projects",
      icon: MoneyBag02Icon,
    },
  ]

  return (
    <DashboardShell>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <CardTitle>Overall utilization</CardTitle>
              <CardDescription>
                Combined spend against the approved portfolio budget.
              </CardDescription>
            </div>
            <p className="font-heading text-xl tabular-nums tracking-[-0.03em]">
              {formatPercent(utilization)}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={utilization} />
          <div className="mt-3 flex justify-between text-muted-foreground text-xs">
            <span>{formatCurrency(totalSpent)} spent</span>
            <span>{formatCurrency(totalBudget)} total</span>
          </div>
        </CardContent>
      </Card>

      <ProjectBudgetTable
        projects={data.projects}
        title="Project budgets"
        action={
          <Button size="sm">
            <HugeiconsIcon icon={WalletAdd01Icon} strokeWidth={2} />
            Set up budget
          </Button>
        }
      />
    </DashboardShell>
  )
}
