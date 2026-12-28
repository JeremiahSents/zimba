import {
  ApplicationError,
  changeMobileProjectUseCase,
  listUserWorkspacesUseCase,
  type MobileWorkspaces,
  readMobileWorkspaceUseCase,
  resolveWorkspace,
} from "@workspace/api"
import { mobileSession } from "@/core/auth/mobile-session"
import { lockedResponse } from "@/core/shared/locked-response"

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  })
}

export async function GET(request: Request) {
  return workspaceRequest(request, false)
}
export async function POST(request: Request) {
  return workspaceRequest(request, true)
}
async function workspaceRequest(request: Request, write: boolean) {
  try {
    const session = await mobileSession(request)
    if (!session) return reply(null, 401)
    const slug = new URL(request.url).searchParams.get("slug")
    if (slug === null) {
      if (write) return reply(null, 400)
      const { workspaces } = await listUserWorkspacesUseCase(session.user.id)
      return reply({
        email: session.user.email,
        workspaces: workspaces.map(
          ({ slug, organizationName, role, viaGrant }) => ({
            slug,
            organizationName,
            role,
            viaGrant,
          })
        ),
      } satisfies MobileWorkspaces)
    }
    const ctx = await resolveWorkspace(session.user.id, slug)
    if (write) {
      const input = await request.json().catch(() => null)
      return reply(await changeMobileProjectUseCase(ctx, input))
    }
    return reply(await readMobileWorkspaceUseCase(ctx))
  } catch (error) {
    const locked = lockedResponse(error)
    if (locked) return locked
    if (error instanceof ApplicationError && error.code === "VALIDATION_FAILED")
      return reply({ error: error.message }, 400)
    if (
      error instanceof ApplicationError &&
      ["NOT_FOUND", "FORBIDDEN"].includes(error.code)
    )
      return reply(null, 403)
    return reply(null, 500)
  }
}
