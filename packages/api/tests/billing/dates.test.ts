import { describe, expect, it } from "vitest"
import {
  addDays,
  billingToday,
  nextCycle,
  previousCycle,
  startOfBillingDay,
} from "../../src/billing/dates"

const monthly = { billingInterval: "monthly", billingDay: 31 }

describe("billing dates", () => {
  it("starts the day at midnight in Kampala, not UTC", () => {
    expect(billingToday(new Date("2026-12-31T20:59:59Z"))).toBe("2026-12-31")
    expect(billingToday(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01")
    expect(startOfBillingDay("2027-01-01").toISOString()).toBe(
      "2026-12-31T21:00:00.000Z"
    )
  })

  it("returns to the 31st after a short month", () => {
    expect(nextCycle("2027-01-31", monthly)).toBe("2027-02-28")
    expect(nextCycle("2027-02-28", monthly)).toBe("2027-03-31")
    expect(previousCycle("2027-03-31", monthly)).toBe("2027-02-28")
  })

  it("crosses years for longer intervals", () => {
    const quarterly = { billingInterval: "quarterly", billingDay: 15 }
    const yearly = { billingInterval: "yearly", billingDay: 29 }
    expect(nextCycle("2026-11-15", quarterly)).toBe("2027-02-15")
    expect(previousCycle("2027-02-15", quarterly)).toBe("2026-11-15")
    expect(nextCycle("2028-02-29", yearly)).toBe("2029-02-28")
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02")
  })
})
