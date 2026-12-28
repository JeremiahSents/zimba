"use server"

import {
  checkInvoicePaymentUseCase,
  type PaywallDto,
  startInvoicePaymentUseCase,
} from "@workspace/api"
import { revalidatePath } from "next/cache"
import { requireMembership } from "@/core/auth/service"
import type { ActionResult } from "@/core/shared/action-result"
import { handleActionError } from "@/core/shared/handle-action-error"

/** Null data means nothing is due any more and the workspace is open. */
type PaywallResult = ActionResult<PaywallDto | null>

export async function payInvoiceAction(input: {
  phone: string
}): Promise<PaywallResult> {
  try {
    // Not requireWorkspaceContext: that refuses a locked workspace.
    const data = await startInvoicePaymentUseCase(
      await requireMembership(),
      input
    )
    if (!data) revalidatePath("/", "layout")
    return { success: true, data }
  } catch (error) {
    return handleActionError(error, "billing.pay")
  }
}

export async function checkPaymentAction(): Promise<PaywallResult> {
  try {
    const data = await checkInvoicePaymentUseCase(await requireMembership())
    if (!data) revalidatePath("/", "layout")
    return { success: true, data }
  } catch (error) {
    return handleActionError(error, "billing.checkPayment")
  }
}
