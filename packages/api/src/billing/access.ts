import { db } from "@workspace/db"
import {
  findNextDueDate,
  findSubscription,
  listDueInvoices,
} from "@workspace/db/billing"
import { ApplicationError } from "../shared/application-error"
import { billingToday, daysBetween } from "./dates"

/** A workspace locks from the day an unpaid invoice falls due. */
export async function isWorkspaceLocked(organizationId: string) {
  const due = await listDueInvoices(db, organizationId, billingToday())
  return due.length > 0
}

/**
 * Days until the workspace locks: at the next billing date, or sooner when a
 * bill whose due date was extended is still unpaid. Null when it is not billed.
 */
export async function readPlanDaysLeftUseCase(
  organizationId: string,
  now = new Date()
) {
  const [plan, dueDate] = await Promise.all([
    findSubscription(db, organizationId),
    findNextDueDate(db, organizationId),
  ])
  const [endsOn] = [plan?.nextBillingDate, dueDate]
    .filter((day) => day != null)
    .sort()
  if (!endsOn) return null
  return Math.max(0, daysBetween(billingToday(now), endsOn))
}

export function workspaceLockedError(): never {
  throw new ApplicationError("PAYMENT_REQUIRED")
}
