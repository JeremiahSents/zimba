import { payPeriodOf } from "@workspace/api/schemas"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { bases, currentPeriod, dueText, dueToday, unitOf } from "@/lib/payroll"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
const on = (date: string) => vi.setSystemTime(new Date(`${date}T12:00:00Z`))

it("counts monthly staff by the month and everyone else by the week", () => {
  on("2026-12-24")
  expect(currentPeriod({ payBasis: "month" }).periodStart).toBe("2026-12-01")
  for (const payBasis of ["day", "week", "task"] as const)
    expect(currentPeriod({ payBasis }).periodStart).toBe("2026-12-21")
})

it("says when a week or month closes", () => {
  const week = payPeriodOf("weekly", "2026-12-24")
  const month = payPeriodOf("monthly", "2026-12-24")
  on("2026-12-24")
  expect(dueText(week)).toBe("Due Sunday")
  expect(dueText(month)).toBe("Due 31 Dec")
  expect(dueToday(week)).toBe(false)
  on("2026-12-27")
  expect(dueText(week)).toBe("Due today")
  on("2026-12-31")
  expect(dueToday(month)).toBe(true)
})

it("labels pay bases for a Paid per picker", () => {
  expect(bases.map((b) => b.label)).toEqual(["Day", "Week", "Month", "Task"])
  expect(unitOf("month")).toBe("month")
})
