import { describe, expect, it } from "vitest"
import {
  mobilePayrollChangeSchema,
  workerInputSchema,
} from "../../src/payroll/schemas"

describe("mobilePayrollChangeSchema", () => {
  it("rejects more than a full day per date", () => {
    expect(
      mobilePayrollChangeSchema.safeParse({
        action: "attendance",
        date: "2026-12-14",
        entries: [{ workerId: "w1", halfDays: 3 }],
      }).success
    ).toBe(false)
  })
  it("prepares weekly and monthly runs only", () => {
    const prepare = (periodType: string) =>
      mobilePayrollChangeSchema.safeParse({
        action: "prepare",
        projectId: "p1",
        lineId: "a1",
        periodType,
        periodStart: "2026-12-01",
      }).success
    expect(prepare("weekly")).toBe(true)
    expect(prepare("monthly")).toBe(true)
    expect(prepare("daily")).toBe(false)
  })
})

it("saves a worker without a budget line", () => {
  expect(
    workerInputSchema.parse({
      projectId: "p1",
      name: "Kato",
      trade: "Mason",
      phone: null,
      payBasis: "day",
      rate: 50_000,
      startDate: "2026-12-01",
    }).budgetItemId
  ).toBeNull()
})
