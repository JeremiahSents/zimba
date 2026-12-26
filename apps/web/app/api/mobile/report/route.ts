import {
  readProjectReportUseCase,
  readReportQuery,
  resolveWorkspace,
} from "@workspace/api"
import { renderProjectReportPdf } from "@workspace/transactional/pdf"
import { mobileSession } from "@/core/auth/mobile-session"
import { unauthorized, validationError } from "@/core/shared/errors"
import { pdfResponse } from "@/core/shared/pdf-response"

/** Renders a project report on demand and returns the PDF bytes. */
export function GET(request: Request) {
  return pdfResponse("reports.mobileProjectPdf", async () => {
    const session = await mobileSession(request)
    if (!session) unauthorized()
    const query = new URL(request.url).searchParams
    const slug = query.get("slug")
    if (!slug) validationError("Choose a workspace.")
    const ctx = await resolveWorkspace(session.user.id, slug)
    return renderProjectReportPdf(
      await readProjectReportUseCase(ctx, readReportQuery(query))
    )
  })
}
