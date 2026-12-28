import { ApplicationError, resolveWorkspace } from "@workspace/api"
import { mobileSession } from "@/core/auth/mobile-session"
import { lockedResponse } from "@/core/shared/locked-response"
import { sendInvitation } from "@/core/team/service"

export async function POST(request: Request) {
  try {
    const session = await mobileSession(request)
    if (!session) return new Response(null, { status: 401 })
    const slug = new URL(request.url).searchParams.get("slug")
    if (!slug) return new Response(null, { status: 400 })
    const ctx = await resolveWorkspace(session.user.id, slug)
    await sendInvitation(
      ctx,
      session.user.name,
      await request.json().catch(() => null)
    )
    return Response.json({ id: "sent" }, { status: 201 })
  } catch (error) {
    const locked = lockedResponse(error)
    if (locked) return locked
    if (error instanceof ApplicationError) {
      if (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        return Response.json(
          { error: "Only owners and site managers can invite people." },
          { status: 403 }
        )
      if (error.code === "VALIDATION_FAILED")
        return Response.json({ error: error.message }, { status: 400 })
    }
    return new Response(null, { status: 500 })
  }
}
