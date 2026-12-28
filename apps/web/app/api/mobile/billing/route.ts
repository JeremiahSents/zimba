import {
  ApplicationError,
  checkInvoicePaymentUseCase,
  getOrganizationMembershipUseCase,
  type MobileBilling,
  startInvoicePaymentUseCase,
  type WorkspaceRole,
} from "@workspace/api"
import { mobileSession } from "@/core/auth/mobile-session"

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  })
}

/**
 * GET says what a locked workspace owes, and POST sends a payment prompt. Like
 * the web paywall, this answers from membership: resolveWorkspace would refuse.
 */
async function handle(request: Request) {
  try {
    const session = await mobileSession(request)
    if (!session) return reply(null, 401)
    const slug = new URL(request.url).searchParams.get("slug")
    if (!slug) return reply(null, 400)
    const membership = await getOrganizationMembershipUseCase(
      session.user.id,
      slug
    )
    if (!membership) return reply(null, 403)
    const ctx = {
      userId: session.user.id,
      organizationId: membership.organizationId,
      role: membership.role as WorkspaceRole,
    }
    const paywall =
      request.method === "POST"
        ? await startInvoicePaymentUseCase(
            ctx,
            await request.json().catch(() => null)
          )
        : await checkInvoicePaymentUseCase(ctx)
    return reply({
      userName: session.user.name,
      organizationName: membership.organizationName,
      paywall,
    } satisfies MobileBilling)
  } catch (error) {
    if (error instanceof ApplicationError) {
      if (error.code === "FORBIDDEN") return reply(null, 403)
      if (error.code === "VALIDATION_FAILED" || error.code === "CONFLICT")
        return reply({ error: error.message }, 400)
    }
    console.error("mobile.billing", error)
    return reply(null, 500)
  }
}

export { handle as GET, handle as POST }
