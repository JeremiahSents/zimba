import {
  ApplicationError,
  readProjectReportUseCase,
  resolveWorkspace,
} from "@workspace/api"
import { renderProjectReportPdf } from "@workspace/transactional/pdf"
import { mobileSession } from "@/core/auth/mobile-session"

const period = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** Renders a project report on demand and returns the PDF bytes. */
export async function GET(request: Request) {
  try {
    const session = await mobileSession(request)
    if (!session) return new Response(null, { status: 401 })
    const params = new URL(request.url).searchParams
    const slug = params.get("slug")
    if (!slug) return new Response(null, { status: 400 })
    const ctx = await resolveWorkspace(session.user.id, slug)
    const from = params.get("from") ?? ""
    const to = params.get("to") ?? ""
    const report = await readProjectReportUseCase(ctx, {
      projectId: params.get("project"),
      from,
      to,
      sections: (params.get("sections") ?? "").split(",").filter(Boolean),
    })
    const pdf = await renderProjectReportPdf({
      ...report,
      periodLabel: `${period.format(new Date(from))} – ${period.format(new Date(to))}`,
      generatedAt: new Date().toISOString(),
    })
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    if (error instanceof ApplicationError) {
      if (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        return new Response(null, { status: 403 })
      if (error.code === "VALIDATION_FAILED")
        return Response.json({ error: error.message }, { status: 400 })
    }
    return new Response(null, { status: 500 })
  }
}
