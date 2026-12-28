import {
  ApplicationError,
  changePayrollUseCase,
  readPayrollUseCase,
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

async function handle(request: Request) {
  try {
    const session = await mobileSession(request)
    if (!session) return reply(null, 401)
    const slug = new URL(request.url).searchParams.get("slug")
    if (!slug) return reply(null, 400)
    const ctx = await resolveWorkspace(session.user.id, slug)
    if (request.method === "GET") return reply(await readPayrollUseCase(ctx))
    return reply(
      await changePayrollUseCase(ctx, await request.json().catch(() => null))
    )
  } catch (error) {
    const locked = lockedResponse(error)
    if (locked) return locked
    if (error instanceof ApplicationError) {
      if (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        return reply(null, 403)
      if (error.code === "VALIDATION_FAILED" || error.code === "CONFLICT")
        return reply({ error: error.message }, 400)
    }
    return reply(null, 500)
  }
}

export { handle as GET, handle as POST }
