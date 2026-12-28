import { runDailyBilling } from "@/core/billing/notices"
import { env } from "@/core/shared/env"
import { handleActionError } from "@/core/shared/handle-action-error"

export const maxDuration = 300

/** Called by Vercel Cron just after midnight in Kampala; see vercel.json. */
export async function GET(request: Request) {
  if (
    !env.CRON_SECRET ||
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`
  )
    return new Response(null, { status: 401 })
  try {
    const result = await runDailyBilling()
    const complete = !result.failedOrganizations && !result.emailsFailed
    return Response.json(result, { status: complete ? 200 : 500 })
  } catch (error) {
    handleActionError(error, "cron.billing")
    return new Response(null, { status: 500 })
  }
}
