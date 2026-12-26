"use server"

import {
  changePayrollUseCase,
  createAllocationUseCase,
  type MobilePayrollChange,
} from "@workspace/api"
import { revalidatePath } from "next/cache"
import { ensureActionSession } from "@/core/auth/action-session"
import { getWorkspaceContext } from "@/core/auth/workspace-context"
import { getWorkspaceSlug } from "@/core/auth/workspace-slug"
import type { ActionResult } from "@/core/shared/action-result"
import { handleActionError } from "@/core/shared/handle-action-error"

export async function changePayrollAction(
  change: MobilePayrollChange
): Promise<ActionResult<{ id: string }>> {
  const authFailure = await ensureActionSession("payroll.change")
  if (authFailure) return authFailure
  try {
    const slug = await getWorkspaceSlug()
    const data = await changePayrollUseCase(
      await getWorkspaceContext(slug),
      change
    )
    revalidatePath(`/${slug}/payroll`)
    // Paying wages records an expense, so everything that totals spending moves.
    if (change.action === "pay") revalidatePath(`/${slug}`, "layout")
    return { success: true, data }
  } catch (error) {
    return handleActionError(error, "payroll.change")
  }
}

export async function createBudgetLineAction(
  projectId: string,
  line: { name: string; budget: number }
): Promise<ActionResult<{ id: string }>> {
  const authFailure = await ensureActionSession("payroll.createLine")
  if (authFailure) return authFailure
  try {
    const slug = await getWorkspaceSlug()
    const created = await createAllocationUseCase(
      await getWorkspaceContext(slug),
      projectId,
      line
    )
    if (!created) throw new Error("Budget line insert failed")
    revalidatePath(`/${slug}`, "layout")
    return { success: true, data: { id: created.id } }
  } catch (error) {
    return handleActionError(error, "payroll.createLine")
  }
}
