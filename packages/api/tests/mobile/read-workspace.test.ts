import { expect, it, vi } from "vitest"
import { readMobileWorkspaceUseCase } from "../../src/mobile/read-workspace"
import { mobileWorkspaceSchema } from "../../src/mobile/schemas"

vi.mock("@workspace/db", () => ({ db: {} }))
vi.mock("@workspace/db/auth", () => ({
  listSignInProviders: async () => [{ providerId: "google" }],
}))
vi.mock("@workspace/db/project_supplier", () => ({
  listAssignments: async () => [
    { projectId: "p", budgetItemId: "line", supplierId: "s" },
  ],
}))

const mocks = vi.hoisted(() => ({
  ledger: vi.fn(),
  projects: vi.fn(),
  suppliers: vi.fn(),
  team: vi.fn(),
}))
vi.mock("../../src/receipts/financial-expenses", () => ({
  readExpenseLedger: mocks.ledger,
}))
vi.mock("../../src/projects/read-projects", () => ({
  listProjectSummariesUseCase: mocks.projects,
  listArchivedProjectSummariesUseCase: async () => [],
}))
vi.mock("../../src/suppliers", () => ({
  listSupplierSummariesUseCase: mocks.suppliers,
}))
vi.mock("../../src/team/read-team", () => ({ listTeamUseCase: mocks.team }))

it("groups lines once per receipt, keeps payment history separate and omits private fields", async () => {
  const ctx = {
    userId: "user",
    organizationId: "org",
    role: "viewer" as const,
    organizationName: "Site",
    slug: "site",
  }
  const date = new Date("2026-06-10")
  const line = {
    receiptId: "a",
    id: "first",
    itemDescription: "Cement",
    taskName: "Roof",
    allocationId: "line",
    source: "expense",
    date,
    supplierId: "s",
    amountCents: 1500,
    paidCents: 500,
  }
  const rows = [
    line,
    { ...line, amountCents: 2500 },
    { ...line, source: "payable", receiptId: "b", paidCents: 0 },
  ]
  mocks.ledger.mockResolvedValue({
    rows,
    paymentsByExpenseId: new Map([
      [
        "a",
        [
          {
            id: "paid",
            amountCents: 1000,
            createdAt: date,
            currency: "UGX",
            reference: "secret",
          },
        ],
      ],
    ]),
    paymentsByPayableId: new Map(),
  })
  mocks.projects.mockResolvedValue([
    {
      id: "p",
      name: "Office",
      location: "Town",
      status: "active",
      currency: "UGX",
      clientName: null,
      buildingType: null,
      landSize: null,
      budgetCents: 9000,
      spentCents: 5500,
      allocations: [{ id: "line", name: "Roof", budgetCents: 9000 }],
    },
  ])
  mocks.suppliers.mockResolvedValue([
    {
      id: "s",
      name: "Supplier",
      receiptCount: "1",
      incurredCents: "4000",
      phone: "0700",
      email: null,
      contactName: null,
      status: "active",
      notes: "secret",
    },
  ])
  mocks.team.mockResolvedValue({
    members: [
      {
        id: "m",
        role: "owner",
        name: "Owner",
        email: "secret",
        image: null,
      },
      {
        id: "me",
        userId: "user",
        role: "viewer",
        name: "Me",
        email: "me@site.ug",
        image: "https://photos.example/me",
      },
    ],
    invitations: [
      {
        id: "i",
        email: "new@site.ug",
        role: "accountant",
        tokenHash: "secret",
        invitedBy: "secret",
      },
    ],
  })
  const payload = await readMobileWorkspaceUseCase(ctx)
  expect(mocks.projects).toHaveBeenCalledWith(ctx, rows)
  for (const fn of [mocks.ledger, mocks.suppliers, mocks.team])
    expect(fn).toHaveBeenCalledWith(ctx)
  expect(mobileWorkspaceSchema.parse(payload)).toEqual(payload)
  expect(payload).toMatchObject({
    userName: "Me",
    userEmail: "me@site.ug",
    userImage: "https://photos.example/me",
    signInMethods: ["google"],
  })
  expect(payload.projects[0]?.lines[0]).toMatchObject({ budget: 90, spent: 55 })
  expect(payload.canManageProjects).toBe(false)
  expect(payload.members.map((m) => m.image)).toEqual([
    null,
    "https://photos.example/me",
  ])
  expect(payload.invitations).toEqual([
    { id: "i", email: "new@site.ug", role: "accountant" },
  ])
  expect(payload.expenses[0].items).toHaveLength(2)
  expect(payload.suppliers[0].assignments).toEqual([
    { projectId: "p", lineId: "line" },
  ])
  expect(payload.expenses).toMatchObject([
    {
      id: "a",
      amount: 40,
      paid: 10,
      status: "partial",
      payments: [{ amount: 10 }],
    },
    { id: "b", amount: 15, payments: [] },
  ])
  expect(payload.suppliers[0]).toMatchObject({
    expenseCount: 1,
    totalSpent: 40,
  })
  expect(JSON.stringify(payload)).not.toContain("secret")
})
