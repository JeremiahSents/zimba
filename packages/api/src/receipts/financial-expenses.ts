import { db } from "@workspace/db"

import {
  findExpenseForOrganization,
  findPayableForOrganization,
  listExpensesForOrganization,
  listPayablePaymentsForPayables,
  listPayablesForOrganization,
  listReceiptLinesWithAllocationForExpenses,
  listReceiptPaymentsForExpenses,
} from "@workspace/db/receipts"
import type { WorkspaceContext } from "../shared/workspace-context"

export type FinancialExpenseRow = {
  id: string
  receiptId: string
  dueDate?: Date | null
  photoUrl?: string | null
  enteredBy?: string | null
  quantity?: number
  unitRateCents?: number
  source: "expense" | "payable"
  organizationId: string
  projectId?: string
  supplierId?: string
  allocationId?: string
  date: Date
  createdAt: Date
  taskName: string
  projectName?: string | null
  supplierName?: string | null
  itemDescription: string
  amountCents: number
  currency?: string
  paidCents: number
  paymentStatus?: string
  categoryState: "assigned" | "uncategorized"
}

export async function listFinancialExpenseRowsUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">,
  projectId?: string
): Promise<FinancialExpenseRow[]> {
  return (await readExpenseLedger(ctx, projectId)).rows
}

export async function readExpenseLedger(
  ctx: Pick<WorkspaceContext, "organizationId">,
  projectId?: string
) {
  const rows = await listExpensesForOrganization(
    db,
    ctx.organizationId,
    projectId
  )
  const payables = await listPayablesForOrganization(db, ctx.organizationId)
  const expenseIds = rows.map(({ expense }) => expense.id)
  const currentExpenseIds = new Set(rows.map(({ expense }) => expense.id))
  const legacyPayableIds = payables
    .filter(({ payable }) => !currentExpenseIds.has(payable.id))
    .map(({ payable }) => payable.id)

  const [expenseLines, expensePayments, payablePayments] = await Promise.all([
    listReceiptLinesWithAllocationForExpenses(
      db,
      ctx.organizationId,
      expenseIds
    ),
    listReceiptPaymentsForExpenses(db, ctx.organizationId, expenseIds),
    listPayablePaymentsForPayables(db, ctx.organizationId, legacyPayableIds),
  ])

  const linesByExpenseId = new Map<string, typeof expenseLines>()
  for (const lineRow of expenseLines) {
    const lineRows = linesByExpenseId.get(lineRow.line.expenseId) ?? []
    lineRows.push(lineRow)
    linesByExpenseId.set(lineRow.line.expenseId, lineRows)
  }

  const paymentsByExpenseId = new Map<string, typeof expensePayments>()
  for (const payment of expensePayments) {
    if (payment.expenseId) {
      const payments = paymentsByExpenseId.get(payment.expenseId) ?? []
      payments.push(payment)
      paymentsByExpenseId.set(payment.expenseId, payments)
    }
    if (payment.payableId && payment.payableId !== payment.expenseId) {
      const payments = paymentsByExpenseId.get(payment.payableId) ?? []
      payments.push(payment)
      paymentsByExpenseId.set(payment.payableId, payments)
    }
  }

  const paymentsByPayableId = new Map<string, typeof payablePayments>()
  for (const payment of payablePayments) {
    if (!payment.payableId) continue
    const payments = paymentsByPayableId.get(payment.payableId) ?? []
    payments.push(payment)
    paymentsByPayableId.set(payment.payableId, payments)
  }

  const expenseRows = rows.map(
    ({ expense, projectName, supplierName, projectCurrency, photoUrl }) => {
      const lines = linesByExpenseId.get(expense.id) ?? []
      const payments = paymentsByExpenseId.get(expense.id) ?? []
      const receiptTotalCents = lines.reduce(
        (sum, { line }) => sum + line.amountCents,
        0
      )
      const receiptPaidCents = payments.reduce(
        (sum, payment) => sum + payment.amountCents,
        0
      )

      let distributedPaidCents = 0
      return lines.map(({ line, allocationName }, index) => {
        const isLastLine = index === lines.length - 1
        const paidCents = isLastLine
          ? receiptPaidCents - distributedPaidCents
          : receiptTotalCents > 0
            ? Math.round(
                (receiptPaidCents * line.amountCents) / receiptTotalCents
              )
            : 0
        distributedPaidCents += paidCents
        return {
          id: line.id,
          receiptId: expense.id,
          photoUrl,
          enteredBy: expense.enteredBy,
          dueDate: expense.dueDate,
          currency: projectCurrency ?? undefined,
          quantity: line.quantity,
          unitRateCents: line.unitRateCents,
          source: "expense" as const,
          organizationId: expense.organizationId,
          projectId: expense.projectId ?? undefined,
          supplierId: expense.supplierId ?? undefined,
          allocationId: line.budgetItemId,
          date: expense.expenseDate ?? expense.createdAt,
          createdAt: expense.createdAt,
          taskName: allocationName ?? "General",
          projectName,
          supplierName,
          itemDescription: line.itemDescription,
          amountCents: line.amountCents,
          paidCents,
          paymentStatus: expense.status,
          categoryState: allocationName
            ? ("assigned" as const)
            : ("uncategorized" as const),
        }
      })
    }
  )

  const payableRows = payables
    .filter(({ payable }) => !currentExpenseIds.has(payable.id))
    .map(({ payable, projectName, supplierName }) => {
      const paidCents = (paymentsByPayableId.get(payable.id) ?? []).reduce(
        (sum, payment) => sum + payment.amountCents,
        0
      )

      return {
        id: payable.id,
        receiptId: payable.id,
        dueDate: payable.dueDate,
        source: "payable" as const,
        organizationId: payable.organizationId,
        projectId: payable.projectId,
        supplierId: payable.supplierId ?? undefined,
        allocationId: undefined,
        date: payable.dueDate ?? payable.createdAt,
        createdAt: payable.createdAt,
        taskName: "Uncategorized",
        projectName,
        supplierName,
        itemDescription: payable.description || payable.title,
        amountCents: payable.amountCents,
        currency: payable.currency,
        paidCents,
        paymentStatus: payable.status,
        categoryState: "uncategorized" as const,
      }
    })

  const sorted: FinancialExpenseRow[] = [
    ...expenseRows.flat(),
    ...payableRows,
  ].sort((a, b) => b.date.getTime() - a.date.getTime())
  return { rows: sorted, paymentsByExpenseId, paymentsByPayableId }
}

export function getExpenseDetailUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">,
  expenseId: string
) {
  return findExpenseForOrganization(db, ctx.organizationId, expenseId)
}

export function getPayableDetailUseCase(
  ctx: Pick<WorkspaceContext, "organizationId">,
  payableId: string
) {
  return findPayableForOrganization(db, ctx.organizationId, payableId)
}
