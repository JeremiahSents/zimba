import { db } from "@workspace/db"
import { setAssignments } from "@workspace/db/project_supplier"
import {
  findActiveProjectForOrganization,
  listAllocationsForProject,
} from "@workspace/db/projects"
import { updateReceiptForOrganization } from "@workspace/db/receipts"
import { findSupplierForOrganization } from "@workspace/db/suppliers"
import {
  recordBalancePayments,
  recordReceiptPaymentUseCase,
} from "../payments/record-receipt-payment"
import { createReceipt } from "../receipts/create-receipt"
import { notFoundError, validationError } from "../shared/application-error"
import { requireRole } from "../shared/authorization"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { createSupplierUseCase, updateSupplierUseCase } from "../suppliers"
import { mobileExpenseChangeSchema } from "./expense-schemas"

export function requireExpenseWriter(ctx: ResolvedWorkspaceContext) {
  requireRole(ctx.role, ["owner", "site_manager", "accountant"])
}
export async function changeMobileExpenseUseCase(
  ctx: ResolvedWorkspaceContext,
  input: unknown
): Promise<{
  id: string
  receiptId?: string
  paymentId?: string | null
  batch?: { receiptId?: string; paymentId?: string | null }[]
}> {
  requireExpenseWriter(ctx)
  const parsed = mobileExpenseChangeSchema.safeParse(input)
  if (!parsed.success)
    validationError("Check the required details, amounts and dates.")
  const change = parsed.data
  const org = ctx.organizationId
  switch (change.action) {
    case "settle": {
      const rows = await recordBalancePayments(
        ctx,
        change.entries.map((entry) => ({
          ...entry,
          method: change.method,
          paymentDate: new Date(change.paymentDate),
          reference: change.reference,
        }))
      )
      if (!rows[0]) validationError("Select a receipt.")
      return {
        id: rows[0].id,
        batch: rows.map((row) => ({
          receiptId: row.expenseId ?? undefined,
          paymentId: change.voucher ? row.id : null,
        })),
      }
    }
    case "supplier": {
      const s = change.id
        ? await updateSupplierUseCase(ctx, change.id, change.details)
        : await createSupplierUseCase(ctx, {
            ...change.details,
            organizationId: org,
          })
      return { id: s.id }
    }
    case "assign": {
      const { supplierId, projectId, lineIds } = change
      await db.transaction(async (tx) => {
        const [supplier] = await findSupplierForOrganization(
          tx,
          org,
          supplierId
        )
        const [project] = await findActiveProjectForOrganization(
          tx,
          org,
          projectId
        )
        if (!supplier || !project)
          notFoundError("Supplier or project not found.")
        const lines = await listAllocationsForProject(tx, org, projectId)
        if (lineIds.some((id) => !lines.some((l) => l.id === id)))
          validationError("Choose budget lines from this project.")
        await setAssignments(tx, org, projectId, supplierId, [
          ...new Set(lineIds),
        ])
      })
      return { id: supplierId }
    }
    case "payment": {
      const saved = await recordReceiptPaymentUseCase(ctx, change)
      return {
        id: saved.id,
        receiptId: saved.expenseId ?? undefined,
        paymentId: change.voucher ? saved.id : null,
      }
    }
    case "dates": {
      const receipt = await updateReceiptForOrganization(db, org, change.id, {
        expenseDate: new Date(change.date),
        dueDate: change.dueDate ? new Date(change.dueDate) : null,
      })
      if (!receipt) notFoundError("Receipt not found.")
      return { id: receipt.id, receiptId: receipt.id }
    }
    case "expense": {
      const [project] = await findActiveProjectForOrganization(
        db,
        org,
        change.projectId
      )
      if (!project) notFoundError("Project not found.")
      const lines = change.items.map((item) => ({
        ...item,
        amountCents: item.quantity * item.unitRateCents,
        allocationId: change.lineId,
      }))
      const amountCents = lines.reduce((sum, l) => sum + l.amountCents, 0)
      const saved = await createReceipt(ctx, {
        ...change,
        lines,
        currency: project.currency,
        expenseDate: change.date,
        payment: change.method
          ? {
              amountCents,
              currency: project.currency,
              method: change.method,
              paymentDate: change.date,
            }
          : undefined,
      })
      return { id: saved.id, receiptId: saved.id, paymentId: saved.paymentId }
    }
  }
}
