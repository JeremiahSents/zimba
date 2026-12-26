import { createProjectWithAllocationsUseCase } from "../projects/create-project"
import { createAllocationUseCase } from "../projects/manage-allocation"
import { updateProjectUseCase } from "../projects/manage-project"
import { validationError } from "../shared/application-error"
import { requireRole } from "../shared/authorization"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { mobileProjectChangeSchema } from "./schemas"

export async function changeMobileProjectUseCase(
  ctx: ResolvedWorkspaceContext,
  input: unknown
): Promise<{ projectId: string; lineId?: string }> {
  requireRole(ctx.role, ["owner", "site_manager"])
  const result = mobileProjectChangeSchema.safeParse(input)
  if (!result.success)
    validationError("Check your project details and budget lines.")
  const change = result.data
  if (change.action === "create") {
    const project = await createProjectWithAllocationsUseCase(ctx, {
      ...change.details,
      organizationId: ctx.organizationId,
      currency: "UGX",
      allocations: change.allocations,
    })
    return { projectId: project.id }
  }
  const { projectId } = change
  if (change.action === "edit") {
    await updateProjectUseCase(ctx, projectId, change.details)
    return { projectId }
  }
  const line = await createAllocationUseCase(ctx, projectId, change.line)
  if (!line) throw new Error("Budget line insert failed")
  return { projectId, lineId: line.id }
}
