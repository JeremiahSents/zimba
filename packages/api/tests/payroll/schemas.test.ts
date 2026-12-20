import { describe, expect, it } from "vitest"
import {
  addDays,
  mobilePayrollChangeSchema,
  weeklyGrossCents,
  weekStartOf,
} from "../../src/payroll/schemas"

describe("weekStartOf", () => {
  it("returns the Monday of the week", () => {
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14")
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14")
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28")
  })
  it("adds days across month ends", () => {
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03")
  })
})

describe("weeklyGrossCents", () => {
  it("multiplies day and task rates by the units logged", () => {
    expect(weeklyGrossCents("day", 6_000_000, 12)).toBe(36_000_000)
    expect(weeklyGrossCents("day", 2_500_000, 11)).toBe(13_750_000)
    expect(weeklyGrossCents("task", 1_000_000, 3)).toBe(1_500_000)
  })
  it("pays the fixed share to weekly and monthly staff who worked", () => {
    expect(weeklyGrossCents("week", 30_000_000, 1)).toBe(30_000_000)
    expect(weeklyGrossCents("month", 90_000_000, 10)).toBe(20_769_231)
  })
  it("pays nothing for a week with no days", () => {
    expect(weeklyGrossCents("month", 90_000_000, 0)).toBe(0)
    expect(weeklyGrossCents("day", 6_000_000, 0)).toBe(0)
  })
})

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
})
