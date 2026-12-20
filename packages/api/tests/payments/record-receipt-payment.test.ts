import type { DatabaseTransaction } from "@workspace/db/executor"
import { beforeEach, describe, expect, it, vi } from "vitest"

const repo = vi.hoisted(() => ({
  lockPaymentTarget: vi.fn(),
  findRecordedPayment: vi.fn(),
  createLedgerPayment: vi.fn(),
  findExpenseForOrganization: vi.fn(),
  findPayableForOrganization: vi.fn(),
  syncExpensePaymentStatus: vi.fn(),
  updatePayableForOrganization: vi.fn(),
}))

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
  recordBalancePayments,
  recordReceiptPaymentUseCase,
} from "../../src/payments/record-receipt-payment"

const context = {
  userId: "user-1",
  organizationId: "org-1",
  role: "accountant" as const,
}

const validInput = {
  supplierId: "supplier-1",
  receiptId: "receipt-1",
  amountCents: 5_000,
  currency: "UGX",
  paymentDate: "2026-07-24",
  method: "cash",
}

describe("recordReceiptPaymentUseCase", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    dbMock.transaction.mockImplementation(
      async <Result>(
        callback: (tx: DatabaseTransaction) => Promise<Result>
      ): Promise<Result> => callback({} as DatabaseTransaction)
    )
    repo.findExpenseForOrganization.mockResolvedValue({
      expense: { supplierId: "supplier-1" },
      lines: [{ line: { amountCents: 12_000 } }],
      payments: [{ amountCents: 2_000 }],
    })
    repo.findPayableForOrganization.mockResolvedValue(null)
    repo.createLedgerPayment.mockResolvedValue({ id: "payment-1" })
  })

  it("locks the target and reuses a confirmed mobile payment on retry", async () => {
    const saved = {
      ...validInput,
      id: "payment-1",
      expenseId: validInput.receiptId,
    }
    repo.findRecordedPayment.mockResolvedValue(saved)
    await expect(
      recordReceiptPaymentUseCase(context, {
        ...validInput,
        idempotencyKey: "ea27f827-e094-43fd-a605-511d94bafe3b",
      })
    ).resolves.toEqual(saved)
    expect(repo.lockPaymentTarget).toHaveBeenCalledWith(
      expect.anything(),
      "org-1",
      "receipt-1"
    )
    expect(repo.createLedgerPayment).not.toHaveBeenCalled()
  })
  it("uses one transaction and locks batch targets in a consistent order", async () => {
    await recordBalancePayments(
      context,
      ["receipt-2", "receipt-1"].map((receiptId, i) => ({
        ...validInput,
        amountCents: 10000,
        receiptId,
        paymentDate: new Date(),
        idempotencyKey: "ea27f827-e094-43fd-a605-511d94bafe3" + i,
      }))
    )
    expect(dbMock.transaction).toHaveBeenCalledTimes(1)
    expect(repo.lockPaymentTarget.mock.calls.map((c) => c[2])).toEqual([
      "receipt-1",
      "receipt-2",
    ])
  })

  it("rejects stale balances during a batch settlement", async () => {
    await expect(
      recordBalancePayments(context, [
        {
          ...validInput,
          paymentDate: new Date(),
          idempotencyKey: "ea27f827-e094-43fd-a605-511d94bafe31",
        },
      ])
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    expect(repo.createLedgerPayment).not.toHaveBeenCalled()
  })

  it("records an expense payment and syncs receipt status in the transaction", async () => {
    const result = await recordReceiptPaymentUseCase(context, validInput)

    expect(result).toEqual({ id: "payment-1" })
    expect(repo.createLedgerPayment).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: "org-1",
        supplierId: "supplier-1",
        expenseId: "receipt-1",
        amountCents: 5_000,
      })
    )
    expect(repo.syncExpensePaymentStatus).toHaveBeenCalledWith(
      expect.anything(),
      "org-1",
      "receipt-1"
    )
  })

  it("records a payable payment and marks it paid when fully settled", async () => {
    repo.findExpenseForOrganization.mockResolvedValue(null)
    repo.findPayableForOrganization.mockResolvedValue({
      payable: {
        currency: "UGX",
        supplierId: "supplier-1",
        amountCents: 5_000,
      },
      payments: [],
    })

    await recordReceiptPaymentUseCase(context, validInput)

    expect(repo.createLedgerPayment).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ payableId: "receipt-1", amountCents: 5_000 })
    )
    expect(repo.updatePayableForOrganization).toHaveBeenCalledWith(
      expect.anything(),
      "org-1",
      "receipt-1",
      { status: "paid" }
    )
    expect(repo.syncExpensePaymentStatus).not.toHaveBeenCalled()
  })

  it("rejects overpayment using server-side outstanding balance", async () => {
    await expect(
      recordReceiptPaymentUseCase(context, {
        ...validInput,
        amountCents: 20_000,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    expect(repo.createLedgerPayment).not.toHaveBeenCalled()
  })

  it("does not apply a different currency to a bill", async () => {
    repo.findExpenseForOrganization.mockResolvedValue(null)
    repo.findPayableForOrganization.mockResolvedValue({
      payable: { supplierId: "supplier-1", currency: "USD", amountCents: 5000 },
      payments: [],
    })
    await expect(
      recordReceiptPaymentUseCase(context, validInput)
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    expect(repo.createLedgerPayment).not.toHaveBeenCalled()
  })

  it("rejects supplier mismatch", async () => {
    await expect(
      recordReceiptPaymentUseCase(context, {
        ...validInput,
        supplierId: "other-supplier",
      })
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    expect(repo.createLedgerPayment).not.toHaveBeenCalled()
  })

  it("returns not found without leaking another workspace", async () => {
    repo.findExpenseForOrganization.mockResolvedValue(null)
    repo.findPayableForOrganization.mockResolvedValue(null)
    await expect(
      recordReceiptPaymentUseCase(context, validInput)
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("rejects unsupported roles before opening the transaction", async () => {
    await expect(
      recordReceiptPaymentUseCase({ ...context, role: "viewer" }, validInput)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(dbMock.transaction).not.toHaveBeenCalled()
  })
})
