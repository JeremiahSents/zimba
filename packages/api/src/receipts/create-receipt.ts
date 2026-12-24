import { db } from "@workspace/db"
import type { DatabaseExecutor } from "@workspace/db/executor"
import { findCompletedFile } from "@workspace/db/files"
import {
  findActiveProjectForOrganization,
  findAllocationForProject,
} from "@workspace/db/projects"
import {
  findExpenseForOrganization,
  findReceiptIdByIdempotencyKey,
  insertReceipt,
  insertReceiptLine,
  insertReceiptPayment,
  updateReceiptPaymentStatus,
} from "@workspace/db/receipts"
import { findSupplierForOrganization } from "@workspace/db/suppliers"
import type { ReceiptCreateOutputDto } from "../schemas"
import { receiptCreateInputSchema } from "../schemas"
import {
  conflictError,
  notFoundError,
  validationError,
} from "../shared/application-error"
import type { WorkspaceContext } from "../shared/workspace-context"

const DEFAULT_PAYMENT_METHOD = "cash"

type ReceiptCreateInput = ReturnType<typeof receiptCreateInputSchema.parse>

export async function createReceipt(
  ctx: WorkspaceContext,
  rawInput: unknown
): Promise<ReceiptCreateOutputDto> {
  const input = receiptCreateInputSchema.parse(rawInput)
  return db.transaction((executor) =>
    createReceiptInTransaction(ctx, executor, input)
  )
}

async function createReceiptInTransaction(
  ctx: WorkspaceContext,
  executor: DatabaseExecutor,
  input: ReceiptCreateInput
): Promise<ReceiptCreateOutputDto> {
  const organizationId = ctx.organizationId

  const [project] = await findActiveProjectForOrganization(
    executor,
    organizationId,
    input.projectId
  )
  if (!project) notFoundError("Project not found.")

  const [supplier] = await findSupplierForOrganization(
    executor,
    organizationId,
    input.supplierId
  )
  if (!supplier) notFoundError("Supplier not found.")

  if (input.receiptFileId) {
    const file = await findCompletedFile(
      executor,
      organizationId,
      input.receiptFileId,
      "expense_receipt"
    )
    if (!file)
      validationError(
        "The receipt file is invalid or belongs to another workspace."
      )
  }

  const totalCents = input.lines.reduce(
    (sum, line) => sum + line.amountCents,
    0
  )
  if (totalCents <= 0)
    validationError("Receipt total must be greater than zero.")

  for (const line of input.lines) {
    if (line.quantity <= 0) validationError("Quantities must be positive.")
    if (line.unitRateCents < 0)
      validationError("Unit rates cannot be negative.")
    if (line.amountCents !== line.quantity * line.unitRateCents)
      validationError(
        "Line amount must equal quantity multiplied by unit rate."
      )
    const [allocation] = await findAllocationForProject(
      executor,
      organizationId,
      input.projectId,
      line.allocationId
    )
    if (!allocation)
      validationError("An allocation does not belong to this project.")
  }

  if (input.payment && input.payment.amountCents > totalCents)
    validationError("Payment cannot exceed the receipt total.")

  const expenseId = crypto.randomUUID()
  const paidCents = input.payment
    ? Math.min(input.payment.amountCents, totalCents)
    : 0
  const paymentStatus =
    paidCents >= totalCents && totalCents > 0
      ? "paid"
      : paidCents > 0
        ? "partial"
        : "unpaid"

  const created = await insertReceipt(executor, {
    id: expenseId,
    organizationId,
    projectId: input.projectId,
    supplierId: input.supplierId,
    receiptFileId: input.receiptFileId,
    enteredBy: ctx.userId,
    dueDate: input.dueDate,
    idempotencyKey: input.idempotencyKey,
    expenseDate: input.expenseDate ?? new Date(),
    status: paymentStatus,
  })
  if (!created) return replaySavedReceipt(ctx, executor, input)

  for (const line of input.lines) {
    await insertReceiptLine(executor, {
      id: crypto.randomUUID(),
      organizationId,
      expenseId,
      budgetItemId: line.allocationId,
      itemDescription: line.itemDescription,
      quantity: line.quantity,
      unitRateCents: line.unitRateCents,
      amountCents: line.amountCents,
    })
  }

  // Minted here rather than left to the column default so the caller can go on
  // to generate this payment's voucher — `insertReceiptPayment` does not return
  // the row it wrote.
  const paymentId = input.payment && paidCents > 0 ? crypto.randomUUID() : null

  if (input.payment && paymentId) {
    await insertReceiptPayment(executor, {
      id: paymentId,
      organizationId,
      expenseId,
      supplierId: input.supplierId,
      amountCents: paidCents,
      currency: input.payment.currency,
      paymentDate: input.payment.paymentDate ?? new Date(),
      method: input.payment.method ?? DEFAULT_PAYMENT_METHOD,
      reference: input.payment.reference,
    })
    await updateReceiptPaymentStatus(
      executor,
      organizationId,
      expenseId,
      paymentStatus
    )
  }

  return {
    id: expenseId,
    paymentId,
    paymentStatus,
    totalCents,
    paidCents,
  }
}

/**
 * A phone that never heard back sends the same save again. Answer with the
 * receipt already on record, unless the form was edited in between: those edits
 * were not saved, so reporting success would lose them silently.
 */
async function replaySavedReceipt(
  ctx: WorkspaceContext,
  executor: DatabaseExecutor,
  input: ReceiptCreateInput
): Promise<ReceiptCreateOutputDto> {
  const id =
    input.idempotencyKey &&
    (await findReceiptIdByIdempotencyKey(
      executor,
      ctx.organizationId,
      input.idempotencyKey
    ))
  const saved =
    id && (await findExpenseForOrganization(executor, ctx.organizationId, id))
  if (!saved) throw new Error("Receipt insert failed")

  const { expense, payments } = saved
  const savedLines = saved.lines.map(({ line }) => ({
    ...line,
    allocationId: line.budgetItemId,
  }))
  const payment = payments[0]
  const unchanged =
    expense.projectId === input.projectId &&
    expense.supplierId === input.supplierId &&
    expense.receiptFileId === (input.receiptFileId ?? null) &&
    expense.dueDate?.getTime() === input.dueDate?.getTime() &&
    (!input.expenseDate ||
      expense.expenseDate?.getTime() === input.expenseDate.getTime()) &&
    describeLines(savedLines) === describeLines(input.lines) &&
    payment?.amountCents === input.payment?.amountCents &&
    (!input.payment ||
      payment?.method === (input.payment.method ?? DEFAULT_PAYMENT_METHOD))
  if (!unchanged)
    conflictError(
      "This expense was already saved. Open it from Expenses to change it."
    )

  return {
    id: expense.id,
    paymentId: payment?.id ?? null,
    paymentStatus: expense.status,
    totalCents: savedLines.reduce((sum, line) => sum + line.amountCents, 0),
    paidCents: payments.reduce((sum, row) => sum + row.amountCents, 0),
  }
}

/** Order-independent, because saved lines come back in no particular order. */
function describeLines(lines: ReceiptCreateInput["lines"]) {
  return JSON.stringify(
    lines
      .map((line) => [
        line.allocationId,
        line.itemDescription,
        line.quantity,
        line.unitRateCents,
      ])
      .map((line) => JSON.stringify(line))
      .sort()
  )
}
