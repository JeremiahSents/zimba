import { readProjectReportUseCase, readReportQuery } from "@workspace/api"
import { renderProjectReportPdf } from "@workspace/transactional/pdf"
import { getWorkspaceContext } from "@/core/auth/workspace-context"
import { pdfResponse } from "@/core/shared/pdf-response"

type Params = { workspaceSlug: string }

export function GET(request: Request, { params }: { params: Promise<Params> }) {
  return pdfResponse("reports.projectPdf", async () => {
    const { workspaceSlug } = await params
    const ctx = await getWorkspaceContext(workspaceSlug)
    const query = new URL(request.url).searchParams
    return renderProjectReportPdf(
      await readProjectReportUseCase(ctx, readReportQuery(query))
    )
  })
}
