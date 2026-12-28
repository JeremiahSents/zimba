import { db } from "@workspace/db"
import { listDueInvoices } from "@workspace/db/billing"
import { ApplicationError } from "../shared/application-error"
import { billingToday } from "./dates"

/** A workspace locks from the day an unpaid invoice falls due. */
export async function isWorkspaceLocked(organizationId: string) {
  const due = await listDueInvoices(db, organizationId, billingToday())
  return due.length > 0
}

export function workspaceLockedError(): never {
  throw new ApplicationError("PAYMENT_REQUIRED")
}
