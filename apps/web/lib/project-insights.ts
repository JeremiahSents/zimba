import { lastTwelveMonths } from "@/lib/months"
import type { ExpenseTableRow, ProjectDashboardResponse } from "@/lib/types"

const DAY_MS = 86_400_000
const CATEGORIES_SHOWN = 5

export type ProjectHealth = "critical" | "watch" | "healthy"

export function getProjectHealth(pct: number): ProjectHealth {
  if (pct >= 80) return "critical"
  if (pct >= 60) return "watch"
  return "healthy"
}

export type MonthlySpend = { month: string; spent: number }

/** What was spent in each of the last 12 months, oldest first. */
export function spendByMonth(
  expenses: ExpenseTableRow[],
  now: Date
): MonthlySpend[] {
  const spent = sumBy(expenses, (expense) => expense.date.slice(0, 7))
  return lastTwelveMonths(now).map((month) => ({
    month,
    spent: spent.get(month) ?? 0,
  }))
}

export type CategorySpend = { category: string; spent: number }

/** The biggest categories, with everything smaller added up as "Other". */
export function spendByCategory(expenses: ExpenseTableRow[]): CategorySpend[] {
  const categories = [...sumBy(expenses, (expense) => expense.task_name.trim())]
    .map(([category, spent]) => ({ category, spent }))
    .filter((row) => row.spent > 0)
    .sort((a, b) => b.spent - a.spent)
  if (categories.length <= CATEGORIES_SHOWN + 1) return categories

  const other = categories
    .slice(CATEGORIES_SHOWN)
    .reduce((sum, row) => sum + row.spent, 0)
  return [
    ...categories.slice(0, CATEGORIES_SHOWN),
    { category: "Everything else", spent: other },
  ]
}

export type ProjectInsights = {
  /** The project that has used the largest share of its budget. */
  closestToBudget?: ProjectDashboardResponse
  /** The project with the most spending in the last 30 days. */
  busiest?: { project: ProjectDashboardResponse; spent: number }
  /** The project whose finish date is next, or furthest past. */
  nextToFinish?: { project: ProjectDashboardResponse; daysLeft: number }
  unpaid: { amount: number; expenses: number }
}

export function getProjectInsights(
  projects: ProjectDashboardResponse[],
  expenses: ExpenseTableRow[],
  now: Date
): ProjectInsights {
  const byId = new Map(projects.map((project) => [project.id, project]))
  const recent = expenses.filter((expense) => {
    const age = now.getTime() - new Date(expense.date).getTime()
    return age >= 0 && age <= 30 * DAY_MS
  })
  const [busiestId, busiestSpent = 0] =
    [...sumBy(recent, (expense) => expense.project_id ?? "")].sort(
      (a, b) => b[1] - a[1]
    )[0] ?? []
  const busiest = byId.get(busiestId ?? "")

  const [next] = projects
    .flatMap((project) =>
      project.target_end_date
        ? [
            {
              project,
              daysLeft: Math.ceil(
                (new Date(project.target_end_date).getTime() - now.getTime()) /
                  DAY_MS
              ),
            },
          ]
        : []
    )
    .sort((a, b) => a.daysLeft - b.daysLeft)

  const owed = expenses.filter((row) => (row.outstanding_amount ?? 0) > 0)

  return {
    closestToBudget: projects
      .filter((project) => project.budget > 0 && project.spent > 0)
      .sort((a, b) => b.pct - a.pct)[0],
    busiest:
      busiest && busiestSpent > 0
        ? { project: busiest, spent: busiestSpent }
        : undefined,
    nextToFinish: next,
    unpaid: {
      amount: owed.reduce((sum, row) => sum + (row.outstanding_amount ?? 0), 0),
      expenses: owed.length,
    },
  }
}

function sumBy(
  expenses: ExpenseTableRow[],
  key: (expense: ExpenseTableRow) => string
) {
  const totals = new Map<string, number>()
  for (const expense of expenses) {
    const id = key(expense)
    totals.set(id, (totals.get(id) ?? 0) + expense.amount)
  }
  return totals
}
