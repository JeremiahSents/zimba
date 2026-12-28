import { db } from "@workspace/db"
import {
  countProjectsActiveBetween,
  findLastInvoice,
  findSubscription,
  insertInvoice,
  listOrganizationOwnerEmails,
  listSubscriptionsBilledBy,
  listSubscriptionsBilledOn,
  lockSubscription,
  setNextBillingDate,
} from "@workspace/db/billing"
import type { DatabaseExecutor } from "@workspace/db/executor"
import { findOrganizationById } from "@workspace/db/organizations"
import {
  addDays,
  billingToday,
  nextCycle,
  previousCycle,
  startOfBillingDay,
} from "./dates"

/** Warning before the workspace locks, since it locks on the billing day itself. */
export const REMINDER_DAYS = 3

type Plan = NonNullable<Awaited<ReturnType<typeof findSubscription>>>

export type BillingNotice = {
  organizationName: string
  slug: string
  amountCents: number
  currency: string
  billingDate: string
  owners: Array<{ email: string; name: string }>
}

/** The bill for the cycle that ends on `periodEnd`, at today's plan. */
export async function priceCycle(
  executor: DatabaseExecutor,
  plan: Plan,
  periodEnd: string
) {
  const last = await findLastInvoice(executor, plan.organizationId)
  const cycleStart = previousCycle(periodEnd, plan)
  // Moving the billing date must not charge the same days twice.
  const periodStart =
    last && last.periodEnd > cycleStart ? last.periodEnd : cycleStart
  if (plan.pricingModel === "flat")
    return { periodStart, projectCount: null, amountCents: plan.amountCents }
  const projectCount = await countProjectsActiveBetween(
    executor,
    plan.organizationId,
    startOfBillingDay(periodStart),
    startOfBillingDay(periodEnd)
  )
  return {
    periodStart,
    projectCount,
    amountCents: projectCount * plan.amountCents,
  }
}

/** Bills every finished cycle, including any that a missed run left behind. */
async function issueInvoices(organizationId: string, today: string) {
  return db.transaction(async (tx) => {
    const plan = await lockSubscription(tx, organizationId)
    const [org] = await findOrganizationById(tx, organizationId)
    if (!plan || !org) return []

    const notices: BillingNotice[] = []
    let billingDate = plan.nextBillingDate
    while (billingDate <= today) {
      const bill = await priceCycle(tx, plan, billingDate)
      if (bill.amountCents > 0) {
        await insertInvoice(tx, {
          organizationId,
          organizationName: org.name,
          pricingModel: plan.pricingModel,
          unitAmountCents: plan.amountCents,
          currency: plan.currency,
          ...bill,
          periodEnd: billingDate,
          dueDate: billingDate,
        })
        notices.push({
          organizationName: org.name,
          slug: org.slug,
          amountCents: bill.amountCents,
          currency: plan.currency,
          billingDate,
          owners: await listOrganizationOwnerEmails(tx, organizationId),
        })
      }
      billingDate = nextCycle(billingDate, plan)
    }
    await setNextBillingDate(tx, organizationId, billingDate)
    return notices
  })
}

/** Run daily. One organization failing does not stop the others being billed. */
export async function issueDueInvoicesUseCase(now = new Date()) {
  const today = billingToday(now)
  const issued: BillingNotice[] = []
  let failed = 0
  for (const { organizationId } of await listSubscriptionsBilledBy(db, today)) {
    try {
      issued.push(...(await issueInvoices(organizationId, today)))
    } catch (error) {
      failed += 1
      console.error("billing.issueInvoices", organizationId, error)
    }
  }
  return { issued, failed }
}

export async function listUpcomingBillsUseCase(
  now = new Date()
): Promise<BillingNotice[]> {
  const billingDate = addDays(billingToday(now), REMINDER_DAYS)
  const upcoming = await listSubscriptionsBilledOn(db, billingDate)
  const notices = await Promise.all(
    upcoming.map(async ({ organizationId, organizationName, slug }) => {
      const plan = await findSubscription(db, organizationId)
      if (!plan) return null
      const { amountCents } = await priceCycle(db, plan, billingDate)
      return {
        organizationName,
        slug,
        amountCents,
        currency: plan.currency,
        billingDate,
        owners: await listOrganizationOwnerEmails(db, organizationId),
      }
    })
  )
  return notices.filter(
    (notice) => notice !== null && notice.amountCents > 0
  ) as BillingNotice[]
}
