import { beforeEach, describe, expect, it, vi } from "vitest"

const repo = vi.hoisted(() => ({
  countOrganizationsByMonth: vi.fn(),
  countProjectsByMonth: vi.fn(),
  listPlatformPayments: vi.fn(),
  listPlatformProjects: vi.fn(),
  listPlatformReceipts: vi.fn(),
  listPlatformSuppliers: vi.fn(),
  readPlatformStats: vi.fn(),
  sumProjectBudgets: vi.fn(),
}))

const billingRepo = vi.hoisted(() => ({
  listCollectedByMonth: vi.fn(),
  listOrganizationsWithSubscription: vi.fn(),
  listSubscriptionPayments: vi.fn(),
  readCollectedTotals: vi.fn(),
}))

vi.mock("@workspace/db/platform", () => repo)
vi.mock("@workspace/db/billing", () => billingRepo)

const dbMock = vi.hoisted(() => ({
  transaction: vi.fn(
    async <Result>(
      callback: (tx: unknown) => Promise<Result>
    ): Promise<Result> => callback({})
  ),
}))

vi.mock("@workspace/db", () => ({ db: dbMock }))

import {
  listPlatformPaymentsUseCase,
  listPlatformProjectsUseCase,
  listPlatformReceiptsUseCase,
  listPlatformSuppliersUseCase,
  readPlatformOverviewUseCase,
} from "../../src/admin/platform"

describe("admin platform read use cases", () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it("lines revenue and growth up on the last 12 months, filling gaps", async () => {
    repo.readPlatformStats.mockResolvedValue({ activeProjects: 3 })
    billingRepo.readCollectedTotals.mockResolvedValue({})
    billingRepo.listSubscriptionPayments.mockResolvedValue([])
    billingRepo.listOrganizationsWithSubscription.mockResolvedValue([])
    repo.sumProjectBudgets.mockResolvedValue([])
    billingRepo.listCollectedByMonth.mockResolvedValue([
      { month: "2026-12", amountCents: 500 },
    ])
    repo.countProjectsByMonth.mockResolvedValue([
      { month: "2026-01", count: 4 },
    ])
    repo.countOrganizationsByMonth.mockResolvedValue([
      { month: "2026-12", count: 2 },
    ])

    const overview = await readPlatformOverviewUseCase(
      new Date("2026-12-29T12:00:00Z")
    )

    expect(overview.months).toHaveLength(12)
    expect(overview.months[0]).toEqual({
      month: "2026-01",
      revenueCents: 0,
      projects: 4,
      organizations: 0,
    })
    expect(overview.months[11]).toEqual({
      month: "2026-12",
      revenueCents: 500,
      projects: 0,
      organizations: 2,
    })
  })

  it("normalizes optional receipt and payment labels", async () => {
    repo.listPlatformReceipts.mockResolvedValue([
      { id: "receipt-1", projectName: null, supplierName: null },
    ])
    repo.listPlatformPayments.mockResolvedValue([
      { id: "payment-1", supplierName: null },
    ])

    await expect(listPlatformReceiptsUseCase()).resolves.toEqual([
      expect.objectContaining({ projectName: "None", supplierName: "None" }),
    ])
    await expect(listPlatformPaymentsUseCase()).resolves.toEqual([
      expect.objectContaining({ supplierName: "None" }),
    ])
  })

  it("delegates supplier and project lists", async () => {
    repo.listPlatformSuppliers.mockReturnValue("suppliers")
    repo.listPlatformProjects.mockReturnValue("projects")

    expect(listPlatformSuppliersUseCase()).toBe("suppliers")
    expect(listPlatformProjectsUseCase()).toBe("projects")
  })
})
