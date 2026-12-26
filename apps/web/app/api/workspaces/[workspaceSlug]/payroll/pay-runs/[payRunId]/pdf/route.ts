import { readPayRunPdfDataUseCase } from "@workspace/api"
import { renderPayrollSheetPdf } from "@workspace/transactional/pdf"
import { getWorkspaceContext } from "@/core/auth/workspace-context"
import { pdfResponse } from "@/core/shared/pdf-response"

type Params = { workspaceSlug: string; payRunId: string }

export function GET(_: Request, { params }: { params: Promise<Params> }) {
  return pdfResponse("payroll.sheetPdf", async () => {
    const { workspaceSlug, payRunId } = await params
    const ctx = await getWorkspaceContext(workspaceSlug)
    return renderPayrollSheetPdf(
      await readPayRunPdfDataUseCase(ctx, { payRunId })
    )
  })
}
