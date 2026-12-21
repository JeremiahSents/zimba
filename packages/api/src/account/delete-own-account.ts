import { db } from "@workspace/db"
import { deleteUser, findUserForUpdate } from "@workspace/db/auth"
import { listFilesForOrganization } from "@workspace/db/files"
import {
  countOrganizationMembers,
  deleteOrganization,
  findSoleOwnerOrganizationsForUser,
} from "@workspace/db/organizations"
import {
  appendPlatformAudit,
  countSuperAdmins,
  findPlatformAccessForUser,
} from "@workspace/db/platform"
import { conflictError, notFoundError } from "../shared/application-error"

/**
 * A person erasing their own account. Their receipts and payroll entries stay
 * with the workspaces they belong to, losing only the author. A workspace they
 * run alone has nobody left to own it, so it is erased with them; one where
 * colleagues remain needs another owner first.
 *
 * Returns the storage keys of the erased workspaces' files, which live outside
 * the database and are deleted by the caller once this has committed.
 */
export async function deleteOwnAccountUseCase(ctx: {
  userId: string
}): Promise<{ fileKeys: string[] }> {
  return db.transaction(async (tx) => {
    const [account] = await findUserForUpdate(tx, ctx.userId)
    if (!account) notFoundError("Account not found.")

    const [access] = await findPlatformAccessForUser(tx, ctx.userId)
    if (access?.role === "super_admin") {
      const [{ value } = { value: 0 }] = await countSuperAdmins(tx)
      if (Number(value ?? 0) <= 1)
        conflictError(
          "You are the last super admin. Promote another super admin first."
        )
    }

    const owned = await findSoleOwnerOrganizationsForUser(tx, ctx.userId)
    for (const organization of owned) {
      if ((await countOrganizationMembers(tx, organization.organizationId)) > 1)
        conflictError(
          `${organization.organizationName} has other members. Make one of them an owner before deleting your account.`
        )
    }

    const fileKeys: string[] = []
    for (const organization of owned) {
      const files = await listFilesForOrganization(
        tx,
        organization.organizationId
      )
      fileKeys.push(...files.map((f) => f.key))
      await deleteOrganization(tx, organization.organizationId)
    }

    await appendPlatformAudit(tx, {
      actorId: ctx.userId,
      targetUserId: null,
      operation: "user_account_self_deleted",
      metadata: {
        deletedUserId: ctx.userId,
        deletedWorkspaces: owned.map((o) => o.organizationName),
      },
    })
    await deleteUser(tx, ctx.userId)

    return { fileKeys }
  })
}
