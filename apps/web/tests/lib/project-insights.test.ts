import { describe, expect, it } from "vitest"
import {
  getProjectInsights,
  spendByCategory,
  spendByMonth,
} from "@/lib/project-insights"
import type { ExpenseTableRow, ProjectDashboardResponse } from "@/lib/types"

const NOW = new Date("2026-12-29T12:00:00Z")

function expense(row: Partial<ExpenseTableRow>) {
  return {
    project_id: "a",
    date: "2026-12-20T00:00:00.000Z",
    task_name: "Labour",
    amount: 100,
    ...row,
  } as ExpenseTableRow
}

function project(row: Partial<ProjectDashboardResponse>) {
  return {
    id: "a",
    budget: 1000,
    spent: 100,
    pct: 10,
    ...row,
  } as ProjectDashboardResponse
}

describe("project insights", () => {
  it("shows twelve months ending with this one, with zero for quiet months", () => {
    const months = spendByMonth(
      [
        expense({}),
        expense({ date: "2026-01-03T00:00:00.000Z", amount: 40 }),
        expense({ date: "2025-12-31T00:00:00.000Z", amount: 999 }),
      ],
      NOW
    )
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({ month: "2026-01", spent: 40 })
    expect(months[1]).toEqual({ month: "2026-02", spent: 0 })
    expect(months[11]).toEqual({ month: "2026-12", spent: 100 })
  })

  it("adds the small categories together so nothing is left out", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((n) =>
      expense({ task_name: `C${n}`, amount: n })
    )
    const categories = spendByCategory(rows)
    expect(categories).toHaveLength(6)
    expect(categories[0]).toEqual({ category: "C7", spent: 7 })
    expect(categories[5]).toEqual({ category: "Everything else", spent: 3 })
  })

  it("picks out the projects that need a look", () => {
    const insights = getProjectInsights(
      [
        project({ target_end_date: "2027-03-01T00:00:00.000Z" }),
        project({
          id: "b",
          pct: 68,
          target_end_date: "2026-12-19T12:00:00.000Z",
        }),
      ],
      [
        expense({ amount: 500, outstanding_amount: 200 }),
        expense({
          project_id: "b",
          amount: 900,
          date: "2026-09-01T00:00:00.000Z",
        }),
      ],
      NOW
    )
    expect(insights.closestToBudget?.id).toBe("b")
    expect(insights.busiest).toMatchObject({ project: { id: "a" }, spent: 500 })
    expect(insights.nextToFinish).toMatchObject({
      project: { id: "b" },
      daysLeft: -10,
    })
    expect(insights.unpaid).toEqual({ amount: 200, expenses: 1 })
  })

  it("has nothing to say about an empty workspace", () => {
    expect(getProjectInsights([], [], NOW)).toEqual({
      closestToBudget: undefined,
      busiest: undefined,
      nextToFinish: undefined,
      unpaid: { amount: 0, expenses: 0 },
    })
  })
})
