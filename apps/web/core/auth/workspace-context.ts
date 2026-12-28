import "server-only"

import { resolveWorkspace } from "@workspace/api"
import { requireMembership } from "./service"

export async function getWorkspaceContext(workspaceSlug: string) {
  // resolveWorkspace checks the lock on the workspace asked for. The session
  // may be about another one, because API routes carry no workspace header.
  const { userId } = await requireMembership()
  return resolveWorkspace(userId, workspaceSlug)
}
