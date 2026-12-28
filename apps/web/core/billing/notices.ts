import "server-only"

import {
  type BillingNotice,
  issueDueInvoicesUseCase,
  listUpcomingBillsUseCase,
  reconcilePaymentsUseCase,
} from "@workspace/api"
import { sendSubscriptionBillEmail } from "@workspace/transactional"
import { env } from "@/core/shared/env"
import { formatMoney, formatShortDate } from "@/lib/format"

/** The daily billing run. Invoices are safe to repeat; each period bills once. */
export async function runDailyBilling() {
  await reconcilePaymentsUseCase()
  const { issued, failed } = await issueDueInvoicesUseCase()
  const upcoming = await listUpcomingBillsUseCase()
  const [due, reminders] = await Promise.all([
    emailOwners(issued, "due"),
    emailOwners(upcoming, "upcoming"),
  ])
  return {
    invoices: issued.length,
    failedOrganizations: failed,
    emailsSent: due.sent + reminders.sent,
    emailsFailed: due.failed + reminders.failed,
  }
}

async function emailOwners(notices: BillingNotice[], kind: "due" | "upcoming") {
  const outcomes = await Promise.allSettled(
    notices.flatMap((notice) =>
      notice.owners.map((owner) =>
        sendSubscriptionBillEmail({
          to: owner.email,
          ownerName: owner.name,
          organizationName: notice.organizationName,
          amount: formatMoney(notice.amountCents / 100),
          billingDate: formatShortDate(notice.billingDate),
          workspaceUrl: `${env.APP_URL ?? env.BETTER_AUTH_URL}/${notice.slug}/home`,
          kind,
        })
      )
    )
  )
  const failures = outcomes.filter((outcome) => outcome.status === "rejected")
  for (const failure of failures)
    console.error("billing.email", kind, failure.reason)
  return {
    sent: outcomes.length - failures.length,
    failed: failures.length,
  }
}
