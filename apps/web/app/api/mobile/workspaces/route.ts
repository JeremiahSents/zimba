import {
  ApplicationError,
  changeMobileProjectUseCase,
  isAccountDeactivatedUseCase,
  listUserWorkspacesUseCase,
  type MobileWorkspaces,
  readMobileWorkspaceUseCase,
  resolveWorkspace,
} from "@workspace/api"
import { auth } from "@/core/auth/auth"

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
  const authorization = request.headers.get("authorization")
  if (!authorization?.startsWith("Bearer ")) return reply(null, 401)
  try {
    // Only the explicit mobile session is authoritative, even if a browser cookie is present.
    const session = await auth.api.getSession({
      headers: new Headers({ authorization }),
    })
    if (!session || (await isAccountDeactivatedUseCase(session.user.id)))
      return reply(null, 401)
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
      const projectId = await changeMobileProjectUseCase(ctx, input)
      return reply({ projectId })
    }
    return reply(await readMobileWorkspaceUseCase(ctx))
  } catch (error) {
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
