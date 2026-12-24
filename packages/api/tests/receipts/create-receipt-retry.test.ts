import { beforeEach, describe, expect, it, vi } from "vitest"

const receipts = vi.hoisted(() => ({
  findExpenseForOrganization: vi.fn(),
  findReceiptIdByIdempotencyKey: vi.fn(),
  insertReceipt: vi.fn(),
  insertReceiptLine: vi.fn(),
  insertReceiptPayment: vi.fn(),
  updateReceiptPaymentStatus: vi.fn(),
}))

vi.mock("@workspace/db", () => ({
  db: { transaction: (run: (tx: unknown) => unknown) => run({}) },
}))
vi.mock("@workspace/db/files", () => ({ findCompletedFile: vi.fn() }))
vi.mock("@workspace/db/projects", () => ({
  findActiveProjectForOrganization: vi.fn().mockResolvedValue([{ id: "p1" }]),
  findAllocationForProject: vi.fn().mockResolvedValue([{ id: "a1" }]),
}))
vi.mock("@workspace/db/suppliers", () => ({
  findSupplierForOrganization: vi.fn().mockResolvedValue([{ id: "s1" }]),
}))
vi.mock("@workspace/db/receipts", () => receipts)

import { createReceipt } from "../../src/receipts/create-receipt"

const ctx = {
  userId: "user-1",
  organizationId: "org-1",
  role: "accountant" as const,
}
const cement = {
  allocationId: "a1",
  itemDescription: "Cement",
  quantity: 2,
  unitRateCents: 5000,
  amountCents: 10000,
}
const sand = {
  ...cement,
  itemDescription: "Sand",
  quantity: 1,
  amountCents: 5000,
}
const input = {
  idempotencyKey: "6f1c1f0e-6d0f-4b57-9a35-1f0f5d1c2b3a",
  projectId: "p1",
  supplierId: "s1",
  expenseDate: "2026-12-22",
  lines: [cement, sand],
  payment: { amountCents: 15000, method: "cash" },
}

describe("retrying a save that already went through", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    receipts.insertReceipt.mockResolvedValue(undefined)
    receipts.findReceiptIdByIdempotencyKey.mockResolvedValue("saved-1")
    receipts.findExpenseForOrganization.mockResolvedValue({
      expense: {
        id: "saved-1",
        projectId: "p1",
        supplierId: "s1",
        receiptFileId: null,
        dueDate: null,
        expenseDate: new Date("2026-12-22"),
        status: "paid",
      },
      lines: [sand, cement].map(({ allocationId, ...line }) => ({
        line: { ...line, budgetItemId: allocationId },
      })),
      payments: [{ id: "pay-1", amountCents: 15000, method: "cash" }],
    })
  })

  it("returns the saved receipt and writes nothing more", async () => {
    await expect(createReceipt(ctx, input)).resolves.toEqual({
      id: "saved-1",
      paymentId: "pay-1",
      paymentStatus: "paid",
      totalCents: 15000,
      paidCents: 15000,
    })
    expect(receipts.insertReceiptLine).not.toHaveBeenCalled()
    expect(receipts.insertReceiptPayment).not.toHaveBeenCalled()
  })

  it.each([
    ["an item", { lines: [{ ...cement, itemDescription: "Lime" }, sand] }],
    ["the supplier", { supplierId: "s2" }],
    ["the date", { expenseDate: "2026-12-23" }],
    ["the payment", { payment: undefined }],
  ])("says so when %s was changed before the retry", async (_, change) => {
    await expect(
      createReceipt(ctx, { ...input, ...change })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("already saved"),
    })
  })
})
