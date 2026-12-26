import { beforeEach, expect, it, vi } from "vitest"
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
  allocations: vi.fn(),
  archivedProjects: vi.fn(),
  ledger: vi.fn(),
  projectAllocations: vi.fn(),
  projects: vi.fn(),
  suppliers: vi.fn(),
  team: vi.fn(),
}))
vi.mock("../../src/receipts/financial-expenses", () => ({
  readExpenseLedger: mocks.ledger,
}))
vi.mock("@workspace/db/projects", () => ({
  listAllocationsForOrganization: mocks.allocations,
  listAllocationsForProject: mocks.projectAllocations,
  listArchivedProjectsForOrganization: mocks.archivedProjects,
  listProjectsForOrganization: mocks.projects,
}))
vi.mock("../../src/suppliers", () => ({
  listSupplierSummariesUseCase: mocks.suppliers,
}))
vi.mock("../../src/team/read-team", () => ({ listTeamUseCase: mocks.team }))

const ctx = {
  userId: "user",
  organizationId: "org",
  role: "viewer" as const,
  organizationName: "Site",
  slug: "site",
}
const project = {
  id: "p",
  name: "Office",
  location: "Town",
  status: "active",
  currency: "UGX",
  clientName: null,
  buildingType: null,
  landSize: null,
  archivedAt: null,
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.projects.mockResolvedValue([project])
  mocks.archivedProjects.mockResolvedValue([])
  mocks.allocations.mockResolvedValue([
    { id: "line", projectId: "p", name: "Roof", budgetCents: 9000 },
  ])
})

it("groups lines once per receipt, keeps payment history separate and omits private fields", async () => {
  const date = new Date("2026-06-10")
  const line = {
    receiptId: "a",
    projectId: "p",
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
  for (const fn of [mocks.ledger, mocks.suppliers, mocks.team])
    expect(fn).toHaveBeenCalledWith(ctx)
  expect(mobileWorkspaceSchema.parse(payload)).toEqual(payload)
  expect(payload).toMatchObject({
    userName: "Me",
    userEmail: "me@site.ug",
    userImage: "https://photos.example/me",
    signInMethods: ["google"],
  })
  expect(payload.projects[0]).toMatchObject({ budget: 90, spent: 55 })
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

it("reads projects and allocations once each without waiting for the ledger", async () => {
  let resolveLedger: (ledger: unknown) => void = () => {}
  mocks.ledger.mockReturnValue(
    new Promise((resolve) => {
      resolveLedger = resolve
    })
  )
  mocks.suppliers.mockResolvedValue([])
  mocks.team.mockResolvedValue({ members: [], invitations: [] })
  mocks.archivedProjects.mockResolvedValue([
    { ...project, id: "old", archivedAt: new Date("2026-01-01") },
  ])
  mocks.allocations.mockResolvedValue([
    { id: "old-line", projectId: "old", name: "Walls", budgetCents: 4000 },
    { id: "line", projectId: "p", name: "Roof", budgetCents: 9000 },
  ])

  const reading = readMobileWorkspaceUseCase(ctx)

  for (const query of [
    mocks.projects,
    mocks.archivedProjects,
    mocks.allocations,
  ])
    expect(query.mock.calls).toEqual([[{}, "org"]])

  resolveLedger({
    rows: [],
    paymentsByExpenseId: new Map(),
    paymentsByPayableId: new Map(),
  })
  const { projects } = await reading

  expect(
    projects.map((p) => [p.id, p.status, p.lines.map((line) => line.id)])
  ).toEqual([
    ["p", "active", ["line"]],
    ["old", "archived", ["old-line"]],
  ])
  expect(mocks.allocations).toHaveBeenCalledTimes(1)
  expect(mocks.projectAllocations).not.toHaveBeenCalled()
})
