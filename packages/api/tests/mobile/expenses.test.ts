import { expect, it, vi } from "vitest"
import { changeMobileExpenseUseCase } from "../../src/mobile/expenses"

const mocks = vi.hoisted(() => ({
  save: vi.fn(async () => ({ id: "r", paymentId: "pay" })),
  assign: vi.fn(),
}))
vi.mock("@workspace/db", () => ({
  db: { transaction: (fn: (tx: object) => unknown) => fn({}) },
}))
vi.mock("@workspace/db/project_supplier", () => ({
  setAssignments: mocks.assign,
}))
vi.mock("@workspace/db/projects", () => ({
  findActiveProjectForOrganization: async () => [{ currency: "UGX" }],
  listAllocationsForProject: async () => [{ id: "line" }],
}))
vi.mock("@workspace/db/suppliers", () => ({
  findSupplierForOrganization: async () => [{ id: "s" }],
}))
vi.mock("@workspace/db/receipts", () => ({}))
vi.mock("../../src/receipts/create-receipt", () => ({
  createReceipt: mocks.save,
}))
vi.mock("../../src/suppliers", () => ({}))
vi.mock("../../src/payments/record-receipt-payment", () => ({}))
const ctx = {
  organizationId: "org",
  userId: "me",
  role: "accountant" as const,
  slug: "site",
  organizationName: "Site",
}
const input = {
  action: "expense",
  idempotencyKey: "ae16b2de-3d75-4eb8-8d31-5cd4c1111070",
  date: "2026-12-01",
  projectId: "p",
  supplierId: "s",
  lineId: "line",
  items: [
    { itemDescription: "Blocks", quantity: 2, unitRateCents: 1500 },
    { itemDescription: "Hire", quantity: 1, unitRateCents: 2250 },
  ],
}
it("derives all line amounts and the initial payment on the server", async () => {
  await changeMobileExpenseUseCase(ctx, {
    ...input,
    method: "bank",
    currency: "USD",
    amountCents: 1,
  })
  expect(mocks.save).toHaveBeenCalledWith(
    ctx,
    expect.objectContaining({
      lines: [
        expect.objectContaining({ amountCents: 3000, allocationId: "line" }),
        expect.objectContaining({ amountCents: 2250 }),
      ],
      payment: expect.objectContaining({ amountCents: 5250, currency: "UGX" }),
    })
  )
})
it("does not create payments for pay later or allow earlier due dates", async () => {
  await changeMobileExpenseUseCase(ctx, input)
  expect(mocks.save).toHaveBeenLastCalledWith(
    ctx,
    expect.objectContaining({ payment: undefined })
  )
  await expect(
    changeMobileExpenseUseCase(ctx, { ...input, dueDate: "2026-11-30" })
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
})
it("rejects viewers and budget lines from other projects", async () => {
  await expect(
    changeMobileExpenseUseCase({ ...ctx, role: "viewer" }, input)
  ).rejects.toMatchObject({ code: "FORBIDDEN" })
  const assignment = {
    action: "assign",
    supplierId: "s",
    projectId: "p",
    lineIds: ["other"],
  }
  await expect(
    changeMobileExpenseUseCase(ctx, assignment)
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  expect(mocks.assign).not.toHaveBeenCalled()
  await changeMobileExpenseUseCase(ctx, {
    ...assignment,
    lineIds: ["line", "line"],
  })
  expect(mocks.assign).toHaveBeenCalledWith({}, "org", "p", "s", ["line"])
})
