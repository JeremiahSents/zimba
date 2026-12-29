import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm"
import { auditLog } from "../audit/schema"
import { user } from "../auth/schema"
import { member, organization } from "../organizations/schema"
import { project } from "../projects/schema"
import { billingMonth } from "../shared/billing-month"
import type { DatabaseExecutor } from "../shared/executor"
import {
  subscription,
  subscriptionInvoice,
  subscriptionPayment,
} from "./schema"

export async function findSubscription(
  executor: DatabaseExecutor,
  organizationId: string
) {
  const [row] = await executor
    .select()
    .from(subscription)
    .where(eq(subscription.organizationId, organizationId))
    .limit(1)
  return row ?? null
}

/** Locks the plan so two billing runs cannot issue the same period. */
export async function lockSubscription(
  executor: DatabaseExecutor,
  organizationId: string
) {
  const [row] = await executor
    .select()
    .from(subscription)
    .where(eq(subscription.organizationId, organizationId))
    .for("update")
  return row ?? null
}

export function upsertSubscription(
  executor: DatabaseExecutor,
  data: typeof subscription.$inferInsert
) {
  const { organizationId: _, ...changes } = data
  return executor
    .insert(subscription)
    .values(data)
    .onConflictDoUpdate({
      target: subscription.organizationId,
      set: { ...changes, updatedAt: new Date() },
    })
}

export function setNextBillingDate(
  executor: DatabaseExecutor,
  organizationId: string,
  nextBillingDate: string
) {
  return executor
    .update(subscription)
    .set({ nextBillingDate })
    .where(eq(subscription.organizationId, organizationId))
}

export async function deleteSubscription(
  executor: DatabaseExecutor,
  organizationId: string
) {
  const [row] = await executor
    .delete(subscription)
    .where(eq(subscription.organizationId, organizationId))
    .returning()
  return row ?? null
}

export function listSubscriptionsBilledBy(
  executor: DatabaseExecutor,
  day: string
) {
  return executor
    .select({ organizationId: subscription.organizationId })
    .from(subscription)
    .where(lte(subscription.nextBillingDate, day))
}

export function listSubscriptionsBilledOn(
  executor: DatabaseExecutor,
  day: string
) {
  return executor
    .select({
      organizationId: subscription.organizationId,
      organizationName: organization.name,
      slug: organization.slug,
    })
    .from(subscription)
    .innerJoin(organization, eq(organization.id, subscription.organizationId))
    .where(eq(subscription.nextBillingDate, day))
}

/**
 * Projects that were active at any moment between two instants. Deleted
 * projects are counted from the audit log, since their row is gone.
 */
export async function countProjectsActiveBetween(
  executor: DatabaseExecutor,
  organizationId: string,
  from: Date,
  to: Date
) {
  const [[existing], [deleted]] = await Promise.all([
    executor
      .select({ value: count() })
      .from(project)
      .where(
        and(
          eq(project.organizationId, organizationId),
          lt(project.createdAt, to),
          or(isNull(project.archivedAt), gte(project.archivedAt, from))
        )
      ),
    executor
      .select({ value: count() })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.organizationId, organizationId),
          eq(auditLog.action, "project.delete"),
          gte(auditLog.createdAt, from),
          sql`coalesce((${auditLog.changes}->>'createdAt')::timestamptz < ${to.toISOString()}::timestamptz, ${auditLog.createdAt} < ${to.toISOString()}::timestamp)`,
          sql`coalesce((${auditLog.changes}->>'archivedAt')::timestamptz >= ${from.toISOString()}::timestamptz, true)`
        )
      ),
  ])
  return (existing?.value ?? 0) + (deleted?.value ?? 0)
}

export async function insertInvoice(
  executor: DatabaseExecutor,
  data: typeof subscriptionInvoice.$inferInsert
) {
  const [row] = await executor
    .insert(subscriptionInvoice)
    .values(data)
    .returning()
  if (!row) throw new Error("Invoice insert failed")
  return row
}

export async function findInvoice(executor: DatabaseExecutor, id: string) {
  const [row] = await executor
    .select()
    .from(subscriptionInvoice)
    .where(eq(subscriptionInvoice.id, id))
    .limit(1)
  return row ?? null
}

export async function findLastInvoice(
  executor: DatabaseExecutor,
  organizationId: string
) {
  const [row] = await executor
    .select()
    .from(subscriptionInvoice)
    .where(eq(subscriptionInvoice.organizationId, organizationId))
    .orderBy(desc(subscriptionInvoice.periodEnd))
    .limit(1)
  return row ?? null
}

/** Open invoices that are due, oldest first: these lock the workspace. */
export function listDueInvoices(
  executor: DatabaseExecutor,
  organizationId: string,
  today: string
) {
  return executor
    .select()
    .from(subscriptionInvoice)
    .where(
      and(
        eq(subscriptionInvoice.organizationId, organizationId),
        eq(subscriptionInvoice.status, "open"),
        lte(subscriptionInvoice.dueDate, today)
      )
    )
    .orderBy(asc(subscriptionInvoice.periodEnd))
}

/** The day the oldest unpaid invoice locks the workspace, due yet or not. */
export async function findNextDueDate(
  executor: DatabaseExecutor,
  organizationId: string
) {
  const [row] = await executor
    .select({ dueDate: subscriptionInvoice.dueDate })
    .from(subscriptionInvoice)
    .where(
      and(
        eq(subscriptionInvoice.organizationId, organizationId),
        eq(subscriptionInvoice.status, "open")
      )
    )
    .orderBy(asc(subscriptionInvoice.dueDate))
    .limit(1)
  return row?.dueDate ?? null
}

export function listInvoices(
  executor: DatabaseExecutor,
  organizationId: string
) {
  return executor
    .select()
    .from(subscriptionInvoice)
    .where(eq(subscriptionInvoice.organizationId, organizationId))
    .orderBy(desc(subscriptionInvoice.periodEnd))
}

/** Changes an invoice only while it is open, so a paid one cannot be altered. */
export async function updateOpenInvoice(
  executor: DatabaseExecutor,
  id: string,
  data: Partial<typeof subscriptionInvoice.$inferInsert>
) {
  const [row] = await executor
    .update(subscriptionInvoice)
    .set(data)
    .where(
      and(
        eq(subscriptionInvoice.id, id),
        eq(subscriptionInvoice.status, "open")
      )
    )
    .returning()
  return row ?? null
}

/** Null when the invoice already has a prompt waiting for approval. */
export async function insertPayment(
  executor: DatabaseExecutor,
  data: typeof subscriptionPayment.$inferInsert
) {
  const [row] = await executor
    .insert(subscriptionPayment)
    .values(data)
    .onConflictDoNothing()
    .returning()
  return row ?? null
}

export async function findLatestPayment(
  executor: DatabaseExecutor,
  invoiceId: string
) {
  const [row] = await executor
    .select()
    .from(subscriptionPayment)
    .where(eq(subscriptionPayment.invoiceId, invoiceId))
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(1)
  return row ?? null
}

/** Moves a payment on only if it has not already settled. */
export async function updateUnsettledPayment(
  executor: DatabaseExecutor,
  id: string,
  data: Partial<typeof subscriptionPayment.$inferInsert>
) {
  const [row] = await executor
    .update(subscriptionPayment)
    .set(data)
    .where(
      and(
        eq(subscriptionPayment.id, id),
        inArray(subscriptionPayment.status, ["pending", "unconfirmed"])
      )
    )
    .returning()
  return row ?? null
}

/** Payments whose outcome is still unknown, for one invoice or everywhere. */
export function listUnsettledPayments(
  executor: DatabaseExecutor,
  createdAfter: Date,
  invoiceIds?: string[]
) {
  return executor
    .select()
    .from(subscriptionPayment)
    .where(
      and(
        inArray(subscriptionPayment.status, ["pending", "unconfirmed"]),
        gte(subscriptionPayment.createdAt, createdAfter),
        invoiceIds
          ? inArray(subscriptionPayment.invoiceId, invoiceIds)
          : undefined
      )
    )
}

export function listSubscriptionPayments(
  executor: DatabaseExecutor,
  options: { organizationId?: string; limit: number }
) {
  return executor
    .select({
      id: subscriptionPayment.id,
      invoiceId: subscriptionPayment.invoiceId,
      organizationId: subscriptionInvoice.organizationId,
      organizationName: subscriptionInvoice.organizationName,
      method: subscriptionPayment.method,
      reference: subscriptionPayment.reference,
      amountCents: subscriptionPayment.amountCents,
      currency: subscriptionPayment.currency,
      phone: subscriptionPayment.phone,
      status: subscriptionPayment.status,
      note: subscriptionPayment.note,
      createdAt: subscriptionPayment.createdAt,
      settledAt: subscriptionPayment.settledAt,
    })
    .from(subscriptionPayment)
    .innerJoin(
      subscriptionInvoice,
      eq(subscriptionInvoice.id, subscriptionPayment.invoiceId)
    )
    .where(
      options.organizationId
        ? eq(subscriptionInvoice.organizationId, options.organizationId)
        : undefined
    )
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(options.limit)
}

export async function readCollectedTotals(
  executor: DatabaseExecutor,
  since: Date
) {
  const total = (method: string, from?: Date) =>
    sql<number>`coalesce(sum(${subscriptionPayment.amountCents}) filter (where ${and(
      eq(subscriptionPayment.method, method),
      from ? gte(subscriptionPayment.settledAt, from) : undefined
    )}), 0)`.mapWith(Number)
  const [[collected], [outstanding]] = await Promise.all([
    executor
      .select({
        collectoCents: total("collecto"),
        collectoSinceCents: total("collecto", since),
        manualCents: total("manual"),
      })
      .from(subscriptionPayment)
      .where(eq(subscriptionPayment.status, "succeeded")),
    executor
      .select({
        cents:
          sql<number>`coalesce(sum(${subscriptionInvoice.amountCents}), 0)`.mapWith(
            Number
          ),
        count: count(),
      })
      .from(subscriptionInvoice)
      .where(
        and(
          eq(subscriptionInvoice.status, "open"),
          isNotNull(subscriptionInvoice.organizationId)
        )
      ),
  ])
  return {
    collectoCents: collected?.collectoCents ?? 0,
    collectoSinceCents: collected?.collectoSinceCents ?? 0,
    manualCents: collected?.manualCents ?? 0,
    outstandingCents: outstanding?.cents ?? 0,
    outstandingCount: outstanding?.count ?? 0,
  }
}

/** Money received in each month that had any. */
export function listCollectedByMonth(executor: DatabaseExecutor, since: Date) {
  const month = billingMonth(subscriptionPayment.settledAt)
  return executor
    .select({
      month,
      amountCents: sql<number>`sum(${subscriptionPayment.amountCents})`.mapWith(
        Number
      ),
    })
    .from(subscriptionPayment)
    .where(
      and(
        eq(subscriptionPayment.status, "succeeded"),
        gte(subscriptionPayment.settledAt, since)
      )
    )
    .groupBy(month)
}

export function listOrganizationsWithSubscription(executor: DatabaseExecutor) {
  return executor
    .select({
      organizationId: organization.id,
      organizationName: organization.name,
      pricingModel: subscription.pricingModel,
      amountCents: subscription.amountCents,
      currency: subscription.currency,
      billingInterval: subscription.billingInterval,
      nextBillingDate: subscription.nextBillingDate,
    })
    .from(organization)
    .leftJoin(subscription, eq(subscription.organizationId, organization.id))
    .orderBy(asc(organization.name))
}

export function listOrganizationOwnerEmails(
  executor: DatabaseExecutor,
  organizationId: string
) {
  return executor
    .select({ email: user.email, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(eq(member.organizationId, organizationId), eq(member.role, "owner"))
    )
}
