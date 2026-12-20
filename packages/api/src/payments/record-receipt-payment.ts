import { db } from "@workspace/db"
import type { DatabaseExecutor } from "@workspace/db/executor"

import {
  createLedgerPayment,
  findExpenseForOrganization,
  findPayableForOrganization,
  findRecordedPayment,
  lockPaymentTarget,
  syncExpensePaymentStatus,
  updatePayableForOrganization,
} from "@workspace/db/receipts"
import { z } from "zod"
import { notFoundError, validationError } from "../shared/application-error"
import { requireRole } from "../shared/authorization"
import type { WorkspaceContext } from "../shared/workspace-context"

const inputSchema = z.object({
  idempotencyKey: z.uuid().optional(),
  supplierId: z.string().trim().min(1),
  receiptId: z.string().trim().min(1),
  amountCents: z.number().int().positive(),
  currency: z.string().trim().length(3),
  paymentDate: z.coerce.date(),
  method: z.string().trim().min(1).max(80),
  reference: z.string().trim().max(240).optional(),
})

export async function recordReceiptPaymentUseCase(
  ctx: WorkspaceContext,
  rawInput: unknown
) {
  requireRole(ctx.role, ["owner", "site_manager", "accountant"])
  const input = inputSchema.safeParse(rawInput)
  if (!input.success) validationError("Enter a valid payment.")

  return db.transaction((tx) => record(tx, ctx, input.data))
}

export async function recordBalancePayments(
  ctx: WorkspaceContext,
  values: z.infer<typeof inputSchema>[]
) {
  requireRole(ctx.role, ["owner", "site_manager", "accountant"])
  const entries = z
    .array(inputSchema.extend({ idempotencyKey: z.uuid() }))
    .min(1)
    .max(100)
    .safeParse(values)
  if (!entries.success) validationError("Check the payment list.")
  if (
    new Set(entries.data.map((row) => row.receiptId)).size !==
    entries.data.length
  )
    validationError("Each receipt can appear only once.")
  return db.transaction(async (tx) => {
    const results = []
    for (const value of entries.data.sort((a, b) =>
      a.receiptId.localeCompare(b.receiptId)
    )) {
      results.push(await record(tx, ctx, value, true))
    }
    return results
  })
}

async function record(
  tx: DatabaseExecutor,
  ctx: WorkspaceContext,
  data: z.infer<typeof inputSchema>,
  settle = false
) {
  const { idempotencyKey } = data
  await lockPaymentTarget(tx, ctx.organizationId, data.receiptId)
  if (idempotencyKey) {
    const saved = await findRecordedPayment(
      tx,
      ctx.organizationId,
      idempotencyKey
    )
    if (saved) {
      if (
        (saved.expenseId ?? saved.payableId) !== data.receiptId ||
        saved.supplierId !== data.supplierId ||
        saved.amountCents !== data.amountCents ||
        saved.currency !== data.currency
      )
        validationError("This payment has already been submitted.")
      return saved
    }
  }
  const expense = await findExpenseForOrganization(
    tx,
    ctx.organizationId,
    data.receiptId
  )
  if (expense) {
    if (expense.projectCurrency && expense.projectCurrency !== data.currency)
      validationError("Use the project currency.")
    if (expense.expense.supplierId !== data.supplierId)
      validationError("Payment supplier does not match this receipt.")
    const totalCents = expense.lines.reduce(
      (sum, item) => sum + item.line.amountCents,
      0
    )
    const paidCents = expense.payments.reduce(
      (sum, payment) => sum + payment.amountCents,
      0
    )
    validateOutstanding(data.amountCents, totalCents - paidCents, settle)
    const payment = await createLedgerPayment(tx, {
      organizationId: ctx.organizationId,
      supplierId: data.supplierId,
      expenseId: data.receiptId,
      idempotencyKey,
      amountCents: data.amountCents,
      currency: data.currency,
      paymentDate: data.paymentDate,
      method: data.method,
      reference: data.reference,
    })
    if (!payment) validationError("Invalid receipt payment.")
    await syncExpensePaymentStatus(tx, ctx.organizationId, data.receiptId)
    return payment
  }

  const payable = await findPayableForOrganization(
    tx,
    ctx.organizationId,
    data.receiptId
  )
  if (!payable) notFoundError("Receipt not found.")
  if (payable.payable.currency !== data.currency)
    validationError("Use the bill currency.")
  if (payable.payable.supplierId !== data.supplierId)
    validationError("Payment supplier does not match this receipt.")
  const paidCents = payable.payments.reduce(
    (sum, payment) => sum + payment.amountCents,
    0
  )
  validateOutstanding(
    data.amountCents,
    payable.payable.amountCents - paidCents,
    settle
  )
  const payment = await createLedgerPayment(tx, {
    organizationId: ctx.organizationId,
    supplierId: data.supplierId,
    payableId: data.receiptId,
    idempotencyKey,
    amountCents: data.amountCents,
    currency: data.currency,
    paymentDate: data.paymentDate,
    method: data.method,
    reference: data.reference,
  })
  if (!payment) validationError("Invalid receipt payment.")
  if (payable.payable.amountCents - paidCents - data.amountCents <= 0) {
    await updatePayableForOrganization(tx, ctx.organizationId, data.receiptId, {
      status: "paid",
    })
  }
  return payment
}

function validateOutstanding(
  amountCents: number,
  outstandingCents: number,
  settle: boolean
) {
  if (outstandingCents <= 0)
    validationError("This receipt is already fully paid.")
  if (amountCents > outstandingCents)
    validationError("Payment cannot exceed the outstanding balance.")
  if (settle && amountCents !== outstandingCents)
    validationError("Balances changed. Refresh before paying all.")
}
