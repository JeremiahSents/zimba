import { beforeEach, describe, expect, it, vi } from "vitest"

const repo = vi.hoisted(() => ({
  findOrganizationDetail: vi.fn(),
  listOrganizationsWithActivity: vi.fn(),
  readOrganizationStats: vi.fn(),
  updateOrganizationStatus: vi.fn(),
}))

const billingRepo = vi.hoisted(() => ({
  listOrganizationsWithSubscription: vi.fn(),
}))
const platformRepo = vi.hoisted(() => ({
  countOrganizationsByMonth: vi.fn(),
  countProjectsByMonth: vi.fn(),
  sumSpendingByMonth: vi.fn(),
}))

vi.mock("@workspace/db/organizations", () => repo)
vi.mock("@workspace/db/billing", () => billingRepo)
vi.mock("@workspace/db/platform", () => platformRepo)

const dbMock = vi.hoisted(() => ({
  transaction: vi.fn(
    async <Result>(
      callback: (tx: unknown) => Promise<Result>
    ): Promise<Result> => callback({})
  ),
}))

vi.mock("@workspace/db", () => ({ db: dbMock }))

import {
  getOrganizationDetailUseCase,
  getOrganizationStatsUseCase,
  readOrganizationsOverviewUseCase,
  updateOrganizationStatusUseCase,
} from "../../src/admin/organizations"

describe("admin organization use cases", () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it("compares each organization with its previous 30 days", async () => {
    const quiet = {
      status: "suspended",
      userCount: 1,
      projectCount: 0,
      spentCents: 0,
      previousSpentCents: 0,
      lastExpenseAt: null,
    }
    repo.listOrganizationsWithActivity.mockResolvedValue([
      { ...quiet, id: "quiet", name: "Quiet" },
      {
        id: "busy",
        name: "Busy",
        status: "active",
        userCount: 3,
        projectCount: 2,
        spentCents: 150,
        previousSpentCents: 100,
        lastExpenseAt: new Date("2026-12-28"),
      },
    ])
    billingRepo.listOrganizationsWithSubscription.mockResolvedValue([
      { organizationId: "busy", pricingModel: "flat" },
      { organizationId: "quiet", pricingModel: null },
    ])
    platformRepo.sumSpendingByMonth.mockResolvedValue([
      { month: "2026-11", amountCents: 100 },
    ])
    platformRepo.countProjectsByMonth.mockResolvedValue([])
    platformRepo.countOrganizationsByMonth.mockResolvedValue([])

    const now = new Date("2026-12-29T12:00:00Z")
    const overview = await readOrganizationsOverviewUseCase(now)

    expect(repo.listOrganizationsWithActivity).toHaveBeenCalledWith(dbMock, {
      since: new Date("2026-11-29T12:00:00Z"),
      previousSince: new Date("2026-10-30T12:00:00Z"),
    })
    expect(overview.organizations).toMatchObject([
      { id: "quiet", onPlan: false, change: null },
      { id: "busy", onPlan: true, change: 0.5 },
    ])
    expect(overview.totals).toEqual({
      active: 1,
      suspended: 1,
      busy: 1,
      projects: 2,
      onPlan: 1,
      spentCents: 150,
      change: 0.5,
    })
    expect(overview.months).toHaveLength(12)
    expect(overview.months[10]).toMatchObject({
      month: "2026-11",
      spentCents: 100,
    })
  })

  it("returns organization detail when found", async () => {
    repo.findOrganizationDetail.mockResolvedValue({ id: "org-1" })

    await expect(getOrganizationDetailUseCase("org-1")).resolves.toEqual({
      id: "org-1",
    })
  })

  it("throws not found when organization detail is missing", async () => {
    repo.findOrganizationDetail.mockResolvedValue(null)

    await expect(getOrganizationDetailUseCase("missing")).rejects.toMatchObject(
      { code: "NOT_FOUND" }
    )
  })

  it("delegates organization stats and status updates", () => {
    repo.readOrganizationStats.mockReturnValue("stats")
    repo.updateOrganizationStatus.mockReturnValue("updated")

    expect(getOrganizationStatsUseCase("org-1")).toBe("stats")
    expect(updateOrganizationStatusUseCase("org-1", "suspended")).toBe(
      "updated"
    )
    expect(repo.readOrganizationStats).toHaveBeenCalledWith(dbMock, "org-1")
    expect(repo.updateOrganizationStatus).toHaveBeenCalledWith(
      dbMock,
      "org-1",
      "suspended"
    )
  })
})
