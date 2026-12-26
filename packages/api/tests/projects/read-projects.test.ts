import { beforeEach, describe, expect, it, vi } from "vitest"

const repo = vi.hoisted(() => ({
  findActiveProjectForOrganization: vi.fn(),
  findExpenseForOrganization: vi.fn(),
  findPayableForOrganization: vi.fn(),
  listAllocationsForOrganization: vi.fn(),
  listAllocationsForProject: vi.fn(),
  listArchivedProjectsForOrganization: vi.fn(),
  listExpensesForOrganization: vi.fn(),
  listPayablesForOrganization: vi.fn(),
  listPayablePaymentsForPayables: vi.fn(),
  listProjectsForOrganization: vi.fn(),
  listReceiptLinesWithAllocationForExpenses: vi.fn(),
  listReceiptPaymentsForExpenses: vi.fn(),
}))

vi.mock("@workspace/db/projects", () => repo)
vi.mock("@workspace/db/receipts", () => repo)

const dbMock = vi.hoisted(() => ({
  transaction: vi.fn(
    async <Result>(
      callback: (tx: unknown) => Promise<Result>
    ): Promise<Result> => callback({})
  ),
}))

vi.mock("@workspace/db", () => ({ db: dbMock }))

import {
  getProjectSummaryUseCase,
  listArchivedProjectSummariesUseCase,
  listProjectSummariesUseCase,
} from "../../src/projects/read-projects"

const ctx = { organizationId: "org-1" }
const project = {
  id: "project-1",
  organizationId: "org-1",
  name: "Villa",
  location: "Kampala",
  status: "active",
  currency: "UGX",
}

describe("project read use cases", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    repo.listProjectsForOrganization.mockResolvedValue([project])
    repo.listArchivedProjectsForOrganization.mockResolvedValue([project])
    repo.findActiveProjectForOrganization.mockResolvedValue([project])
    const allocations = [
      { id: "allocation-1", projectId: "project-1", budgetCents: 700 },
      { id: "allocation-2", projectId: "project-1", budgetCents: 300 },
    ]
    repo.listAllocationsForOrganization.mockResolvedValue(allocations)
    repo.listAllocationsForProject.mockResolvedValue(allocations)
    repo.listExpensesForOrganization.mockResolvedValue([])
    repo.listPayablesForOrganization.mockResolvedValue([])
    repo.listPayablePaymentsForPayables.mockResolvedValue([])
    repo.listReceiptLinesWithAllocationForExpenses.mockResolvedValue([])
    repo.listReceiptPaymentsForExpenses.mockResolvedValue([])
  })

  it("lists active project summaries with computed financial totals", async () => {
    repo.listExpensesForOrganization.mockResolvedValue([
      {
        expense: {
          id: "receipt-1",
          organizationId: "org-1",
          projectId: "project-1",
          supplierId: null,
          createdAt: new Date(),
          expenseDate: null,
          paymentStatus: "unpaid",
        },
        projectName: "Villa",
        supplierName: null,
      },
    ])
    repo.listReceiptLinesWithAllocationForExpenses.mockResolvedValue([
      {
        line: {
          id: "line-1",
          expenseId: "receipt-1",
          allocationId: "allocation-1",
          itemDescription: "Cement",
          amountCents: 250,
        },
        allocationName: "Foundation",
      },
    ])

    await expect(listProjectSummariesUseCase(ctx)).resolves.toEqual([
      expect.objectContaining({
        id: "project-1",
        budgetCents: 1000,
        spentCents: 250,
        remainingCents: 750,
      }),
    ])
  })

  it("lists archived project summaries through the archived repository query", async () => {
    await listArchivedProjectSummariesUseCase(ctx)

    expect(repo.listArchivedProjectsForOrganization).toHaveBeenCalledWith(
      dbMock,
      "org-1"
    )
    expect(repo.listProjectsForOrganization).not.toHaveBeenCalled()
  })

  it.each([
    ["active", listProjectSummariesUseCase, repo.listProjectsForOrganization],
    [
      "archived",
      listArchivedProjectSummariesUseCase,
      repo.listArchivedProjectsForOrganization,
    ],
  ])("groups one organization allocation query across %s projects", async (_, list, listRows) => {
    listRows.mockResolvedValue([
      project,
      { ...project, id: "project-2" },
      { ...project, id: "project-3" },
    ])
    repo.listAllocationsForOrganization.mockResolvedValue([
      { id: "c", projectId: "project-2", budgetCents: 50 },
      { id: "b", projectId: "project-1", budgetCents: 300 },
      { id: "a", projectId: "project-2", budgetCents: 20 },
    ])

    const summaries = await list(ctx)

    expect(
      summaries.map((p) => [
        p.id,
        p.allocations.map((item) => item.id),
        p.budgetCents,
      ])
    ).toEqual([
      ["project-1", ["b"], 300],
      ["project-2", ["c", "a"], 70],
      ["project-3", [], 0],
    ])
    expect(repo.listAllocationsForOrganization.mock.calls).toEqual([
      [dbMock, "org-1"],
    ])
    expect(repo.listAllocationsForProject).not.toHaveBeenCalled()
  })

  it("reads only the requested project's allocations for a single summary", async () => {
    await expect(
      getProjectSummaryUseCase(ctx, "project-1")
    ).resolves.toMatchObject({ id: "project-1", budgetCents: 1000 })

    expect(repo.listAllocationsForProject.mock.calls).toEqual([
      [dbMock, "org-1", "project-1"],
    ])
    expect(repo.listAllocationsForOrganization).not.toHaveBeenCalled()
  })

  it("returns null for an unknown active project", async () => {
    repo.findActiveProjectForOrganization.mockResolvedValue([])

    await expect(getProjectSummaryUseCase(ctx, "missing")).resolves.toBeNull()
  })
})
