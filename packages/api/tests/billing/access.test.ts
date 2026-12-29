import { beforeEach, describe, expect, it, vi } from "vitest"

const billingRepo = vi.hoisted(() => ({
  findSubscription: vi.fn(),
  findNextDueDate: vi.fn(),
  listDueInvoices: vi.fn(),
}))

vi.mock("@workspace/db", () => ({ db: {} }))
vi.mock("@workspace/db/billing", () => billingRepo)

import { readPlanDaysLeftUseCase } from "../../src/billing/access"

const now = new Date("2026-12-29T12:00:00Z")

describe("readPlanDaysLeftUseCase", () => {
  beforeEach(() => {
    billingRepo.findSubscription.mockResolvedValue({
      nextBillingDate: "2027-01-10",
    })
    billingRepo.findNextDueDate.mockResolvedValue(null)
  })

  it("counts down to the next billing date", async () => {
    expect(await readPlanDaysLeftUseCase("org", now)).toBe(12)
  })

  it("counts down to an extended bill when that locks sooner", async () => {
    billingRepo.findNextDueDate.mockResolvedValue("2026-12-31")
    expect(await readPlanDaysLeftUseCase("org", now)).toBe(2)
  })

  it("stops at zero while the daily billing run is pending", async () => {
    billingRepo.findSubscription.mockResolvedValue({
      nextBillingDate: "2026-12-28",
    })
    expect(await readPlanDaysLeftUseCase("org", now)).toBe(0)
  })

  it("is null for a workspace that is not billed", async () => {
    billingRepo.findSubscription.mockResolvedValue(null)
    expect(await readPlanDaysLeftUseCase("org", now)).toBeNull()
  })
})
