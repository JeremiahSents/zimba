import { db } from "@workspace/db"
import {
  findLatestPayment,
  insertPayment,
  listDueInvoices,
  listUnsettledPayments,
  updateOpenInvoice,
  updateUnsettledPayment,
} from "@workspace/db/billing"
import { conflictError, validationError } from "../shared/application-error"
import { requireRole } from "../shared/authorization"
import type { WorkspaceContext } from "../shared/workspace-context"
import { isCollectoConfigured, readCollection, requestToPay } from "./collecto"
import { billingToday } from "./dates"
import { payInvoiceSchema } from "./schemas"

/** Long after a mobile-money prompt has expired on the phone. */
const PROMPT_LIFETIME_MS = 10 * 60 * 1000
/** How long an unanswered payment is still worth asking Collecto about. */
const RECHECK_MS = 7 * 24 * 60 * 60 * 1000

type Payment = Awaited<ReturnType<typeof listUnsettledPayments>>[number]
type BillingContext = Pick<WorkspaceContext, "organizationId" | "role">

export type PaymentProgress = {
  status: "pending" | "unconfirmed" | "failed" | "succeeded"
  phone: string | null
  note: string | null
}

export type PaywallDto = {
  canPay: boolean
  /** False when online payment is not set up on this deployment. */
  paysOnline: boolean
  totalCents: number
  currency: string
  /** Oldest first. The first one is the one a payment settles. */
  invoices: Array<{
    id: string
    amountCents: number
    pricingModel: string
    projectCount: number | null
    unitAmountCents: number
    periodStart: string
    periodEnd: string
  }>
  payment: PaymentProgress | null
}

export function newPaymentReference() {
  return `ZIMBA-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`
}

/** Null when nothing is due and the workspace is open. */
export async function readPaywallUseCase(
  ctx: BillingContext
): Promise<PaywallDto | null> {
  const invoices = await listDueInvoices(db, ctx.organizationId, billingToday())
  const [current] = invoices
  if (!current) return null
  const payment = await findLatestPayment(db, current.id)
  return {
    canPay: ctx.role === "owner",
    paysOnline: isCollectoConfigured(),
    totalCents: invoices.reduce((sum, row) => sum + row.amountCents, 0),
    currency: current.currency,
    invoices: invoices.map((row) => ({
      id: row.id,
      amountCents: row.amountCents,
      pricingModel: row.pricingModel,
      projectCount: row.projectCount,
      unitAmountCents: row.unitAmountCents,
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
    })),
    payment: payment && {
      status: payment.status as PaymentProgress["status"],
      phone: payment.phone,
      note: payment.note,
    },
  }
}

/** Sends a mobile-money prompt for the oldest invoice that is due. */
export async function startInvoicePaymentUseCase(
  ctx: BillingContext & { userId: string },
  rawInput: unknown
): Promise<PaywallDto | null> {
  requireRole(ctx.role, ["owner"])
  const input = payInvoiceSchema.safeParse(rawInput)
  if (!input.success)
    validationError(input.error.issues[0]?.message ?? "Check the number.")
  if (!isCollectoConfigured())
    conflictError("Online payment is not available. Contact support to pay.")

  const [invoice] = await listDueInvoices(
    db,
    ctx.organizationId,
    billingToday()
  )
  if (!invoice) return null

  // Saved before the prompt goes out, so a crash cannot lose a payment and a
  // second click cannot send a second prompt.
  const payment = await insertPayment(db, {
    invoiceId: invoice.id,
    method: "collecto",
    reference: newPaymentReference(),
    amountCents: invoice.amountCents,
    currency: invoice.currency,
    phone: input.data.phone,
    status: "pending",
    createdBy: ctx.userId,
  })
  if (!payment)
    conflictError("A payment prompt is already waiting for approval.")

  const prompt = await requestToPay({
    phone: input.data.phone,
    amount: payment.amountCents / 100,
    reference: payment.reference,
  })
  if (prompt.state === "sent")
    await updateUnsettledPayment(db, payment.id, {
      providerTransactionId: prompt.transactionId,
    })
  if (prompt.state === "rejected")
    await updateUnsettledPayment(db, payment.id, {
      status: "failed",
      note: prompt.message,
    })
  return readPaywallUseCase(ctx)
}

/** Asks Collecto about unsettled payments, then reports what is still due. */
export async function checkInvoicePaymentUseCase(
  ctx: BillingContext
): Promise<PaywallDto | null> {
  const invoices = await listDueInvoices(db, ctx.organizationId, billingToday())
  if (invoices.length === 0) return null
  await reconcile(invoices.map((invoice) => invoice.id))
  return readPaywallUseCase(ctx)
}

/** Run daily, for owners who approved a prompt and never came back. */
export function reconcilePaymentsUseCase() {
  return reconcile()
}

async function reconcile(invoiceIds?: string[]) {
  const unsettled = await listUnsettledPayments(
    db,
    new Date(Date.now() - RECHECK_MS),
    invoiceIds
  )
  await Promise.all(unsettled.map(refreshPayment))
}

async function refreshPayment(payment: Payment) {
  const result = payment.providerTransactionId
    ? await readCollection(payment.providerTransactionId)
    : null

  if (result?.state === "failed") {
    await updateUnsettledPayment(db, payment.id, {
      status: "failed",
      note: result.message ?? "The mobile money payment failed.",
    })
    return
  }
  if (result?.state === "succeeded") {
    const matches =
      (result.reference === null || result.reference === payment.reference) &&
      (result.amount === null || result.amount * 100 === payment.amountCents)
    if (matches) return settlePayment(payment)
    await updateUnsettledPayment(db, payment.id, {
      status: "unconfirmed",
      note: `Collecto reported ${result.amount ?? "no amount"} for ${result.reference ?? "no reference"}.`,
    })
    return
  }
  // Frees the owner to try again, while we keep asking about this one.
  if (
    payment.status === "pending" &&
    Date.now() - payment.createdAt.getTime() > PROMPT_LIFETIME_MS
  )
    await updateUnsettledPayment(db, payment.id, { status: "unconfirmed" })
}

/** The money arrived, so it is recorded even if the invoice closed meanwhile. */
async function settlePayment(payment: Payment) {
  const now = new Date()
  await db.transaction(async (tx) => {
    const settled = await updateUnsettledPayment(tx, payment.id, {
      status: "succeeded",
      settledAt: now,
      note: null,
    })
    if (settled)
      await updateOpenInvoice(tx, payment.invoiceId, {
        status: "paid",
        paidAt: now,
      })
  })
}
