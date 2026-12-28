import { db } from "@workspace/db"
import {
  deleteSubscription,
  findInvoice,
  findLastInvoice,
  findSubscription,
  insertPayment,
  listInvoices,
  listOrganizationsWithSubscription,
  listSubscriptionPayments,
  listUnsettledPayments,
  readCollectedTotals,
  updateOpenInvoice,
  updateUnsettledPayment,
  upsertSubscription,
} from "@workspace/db/billing"
import type { DatabaseExecutor } from "@workspace/db/executor"
import { findOrganizationById } from "@workspace/db/organizations"
import { appendPlatformAudit } from "@workspace/db/platform"
import type { ZodType } from "zod"
import { assertSuperAdmin } from "../admin/workspace-access"
import {
  conflictError,
  notFoundError,
  validationError,
} from "../shared/application-error"
import { billingToday, nextCycle, startOfBillingDay } from "./dates"
import { issueInvoices, priceCycle } from "./invoices"
import { newPaymentReference } from "./payments"
import {
  extendInvoiceSchema,
  markInvoicePaidSchema,
  subscriptionPlanSchema,
  voidInvoiceSchema,
} from "./schemas"

type AdminContext = { actorId: string }

const ONLY_SUPER_ADMINS = "Only super admins can change billing."

export type SubscriptionPaymentDto = Awaited<
  ReturnType<typeof listSubscriptionPayments>
>[number]
export type SubscriptionInvoiceDto = Awaited<
  ReturnType<typeof listInvoices>
>[number]
export type OrganizationPlanDto = Awaited<
  ReturnType<typeof listOrganizationsWithSubscription>
>[number]
export type OrganizationBillingDto = Awaited<
  ReturnType<typeof readOrganizationBillingUseCase>
>

function parse<Result>(schema: ZodType<Result>, input: unknown): Result {
  const parsed = schema.safeParse(input)
  if (!parsed.success)
    validationError(parsed.error.issues[0]?.message ?? "Check the details.")
  return parsed.data
}

function audit(
  executor: DatabaseExecutor,
  ctx: AdminContext,
  operation: string,
  metadata: Record<string, unknown>
) {
  return appendPlatformAudit(executor, {
    actorId: ctx.actorId,
    operation,
    metadata,
  })
}

export async function readOrganizationBillingUseCase(organizationId: string) {
  const [plan, invoices, payments] = await Promise.all([
    findSubscription(db, organizationId),
    listInvoices(db, organizationId),
    listSubscriptionPayments(db, { organizationId, limit: 50 }),
  ])
  const next = plan && (await priceCycle(db, plan, plan.nextBillingDate))
  return { plan, next, invoices, payments, today: billingToday() }
}

export async function readBillingOverviewUseCase() {
  const monthStart = `${billingToday().slice(0, 7)}-01`
  const [totals, organizations, payments] = await Promise.all([
    readCollectedTotals(db, startOfBillingDay(monthStart)),
    listOrganizationsWithSubscription(db),
    listSubscriptionPayments(db, { limit: 100 }),
  ])
  return { totals, organizations, payments }
}

/**
 * A billing date of today or earlier bills and locks the workspace at once.
 * Returns how many bills that created.
 */
export async function saveSubscriptionUseCase(
  ctx: AdminContext,
  rawInput: unknown
) {
  const input = parse(subscriptionPlanSchema, rawInput)
  const today = billingToday()
  return db.transaction(async (tx) => {
    await assertSuperAdmin(tx, ctx.actorId, ONLY_SUPER_ADMINS)
    const [org] = await findOrganizationById(tx, input.organizationId)
    if (!org) notFoundError("Organization not found.")

    const current = await findSubscription(tx, org.id)
    const moved = current?.nextBillingDate !== input.nextBillingDate
    const billingDay =
      current && !moved
        ? current.billingDay
        : Number(input.nextBillingDate.slice(8))
    if (moved) {
      // One bill at most, so a mistyped year cannot charge for all of it.
      const following = nextCycle(input.nextBillingDate, {
        billingInterval: input.billingInterval,
        billingDay,
      })
      if (following <= today)
        validationError("Choose a date within the last billing cycle.")
      const last = await findLastInvoice(tx, org.id)
      if (last && input.nextBillingDate <= last.periodEnd)
        validationError("Choose a date after the last billed period.")
    }

    await upsertSubscription(tx, {
      organizationId: org.id,
      pricingModel: input.pricingModel,
      amountCents: input.amount * 100,
      billingInterval: input.billingInterval,
      nextBillingDate: input.nextBillingDate,
      billingDay,
    })
    await audit(tx, ctx, "billing.plan_saved", { ...input })
    const bills = await issueInvoices(tx, org.id, today)
    return bills.length
  })
}

export async function removeSubscriptionUseCase(
  ctx: AdminContext,
  organizationId: string
) {
  await db.transaction(async (tx) => {
    await assertSuperAdmin(tx, ctx.actorId, ONLY_SUPER_ADMINS)
    const removed = await deleteSubscription(tx, organizationId)
    if (!removed) notFoundError("This organization has no plan.")
    await audit(tx, ctx, "billing.plan_removed", { ...removed })
  })
}

/** For money that did not come through the paywall, or that we could not confirm. */
export async function markInvoicePaidUseCase(
  ctx: AdminContext,
  rawInput: unknown
) {
  const input = parse(markInvoicePaidSchema, rawInput)
  await db.transaction(async (tx) => {
    await assertSuperAdmin(tx, ctx.actorId, ONLY_SUPER_ADMINS)
    const now = new Date()
    const invoice = await changeOpenInvoice(tx, input.invoiceId, {
      status: "paid",
      paidAt: now,
    })
    const settled = { status: "succeeded", settledAt: now, note: input.note }
    // Settling the prompt we already know about keeps it from being counted
    // twice if Collecto confirms it later.
    const [unsettled] =
      input.method === "collecto"
        ? await listUnsettledPayments(tx, new Date(0), [invoice.id])
        : []
    if (unsettled) await updateUnsettledPayment(tx, unsettled.id, settled)
    else
      await insertPayment(tx, {
        invoiceId: invoice.id,
        method: input.method,
        reference: newPaymentReference(),
        amountCents: invoice.amountCents,
        currency: invoice.currency,
        createdBy: ctx.actorId,
        ...settled,
      })
    await audit(tx, ctx, "billing.invoice_marked_paid", { ...input })
  })
}

export async function extendInvoiceUseCase(
  ctx: AdminContext,
  rawInput: unknown
) {
  const input = parse(extendInvoiceSchema, rawInput)
  if (input.dueDate <= billingToday())
    validationError("Choose a date after today.")
  await db.transaction(async (tx) => {
    await assertSuperAdmin(tx, ctx.actorId, ONLY_SUPER_ADMINS)
    await changeOpenInvoice(tx, input.invoiceId, { dueDate: input.dueDate })
    await audit(tx, ctx, "billing.invoice_extended", { ...input })
  })
}

export async function voidInvoiceUseCase(ctx: AdminContext, rawInput: unknown) {
  const input = parse(voidInvoiceSchema, rawInput)
  await db.transaction(async (tx) => {
    await assertSuperAdmin(tx, ctx.actorId, ONLY_SUPER_ADMINS)
    await changeOpenInvoice(tx, input.invoiceId, { status: "void" })
    await audit(tx, ctx, "billing.invoice_voided", { ...input })
  })
}

async function changeOpenInvoice(
  executor: DatabaseExecutor,
  invoiceId: string,
  data: Parameters<typeof updateOpenInvoice>[2]
) {
  const updated = await updateOpenInvoice(executor, invoiceId, data)
  if (updated) return updated
  if (!(await findInvoice(executor, invoiceId)))
    notFoundError("Invoice not found.")
  conflictError("This invoice is already closed.")
}
