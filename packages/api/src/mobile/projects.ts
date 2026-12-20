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
) {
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
    return project.id
  }
  if (change.action === "edit")
    await updateProjectUseCase(ctx, change.projectId, change.details)
  else await createAllocationUseCase(ctx, change.projectId, change.line)
  return change.projectId
}
