"use server"

import {
  extendInvoiceUseCase,
  markInvoicePaidUseCase,
  removeSubscriptionUseCase,
  type SubscriptionPlanInput,
  saveSubscriptionUseCase,
  voidInvoiceUseCase,
} from "@workspace/api"
import { revalidatePath } from "next/cache"
import { requirePlatformRole } from "@/core/auth/service"
import type { ActionResult } from "@/core/shared/action-result"
import { handleActionError } from "@/core/shared/handle-action-error"

async function changeBilling<Result>(
  operation: string,
  change: (ctx: { actorId: string }) => Promise<Result>
): Promise<ActionResult<Result>> {
  try {
    const { user } = await requirePlatformRole(["super_admin"])
    const data = await change({ actorId: user.id })
    revalidatePath("/billing")
    revalidatePath("/organizations/[id]", "page")
    return { success: true, data }
  } catch (error) {
    return handleActionError(error, `billing.${operation}`)
  }
}

export async function saveSubscriptionAction(input: SubscriptionPlanInput) {
  return changeBilling("savePlan", (ctx) => saveSubscriptionUseCase(ctx, input))
}

export async function removeSubscriptionAction(organizationId: string) {
  return changeBilling("removePlan", (ctx) =>
    removeSubscriptionUseCase(ctx, organizationId)
  )
}

export async function markInvoicePaidAction(input: {
  invoiceId: string
  method: string
  note: string
}) {
  return changeBilling("markPaid", (ctx) => markInvoicePaidUseCase(ctx, input))
}

export async function extendInvoiceAction(input: {
  invoiceId: string
  dueDate: string
}) {
  return changeBilling("extend", (ctx) => extendInvoiceUseCase(ctx, input))
}

export async function voidInvoiceAction(input: { invoiceId: string }) {
  return changeBilling("void", (ctx) => voidInvoiceUseCase(ctx, input))
}
