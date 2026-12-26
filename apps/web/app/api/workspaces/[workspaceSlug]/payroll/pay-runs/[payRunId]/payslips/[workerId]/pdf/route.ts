import { readPayslipPdfDataUseCase } from "@workspace/api"
import { renderPayslipPdf } from "@workspace/transactional/pdf"
import { getWorkspaceContext } from "@/core/auth/workspace-context"
import { pdfResponse } from "@/core/shared/pdf-response"

type Params = { workspaceSlug: string; payRunId: string; workerId: string }

export function GET(_: Request, { params }: { params: Promise<Params> }) {
  return pdfResponse("payroll.payslipPdf", async () => {
    const { workspaceSlug, payRunId, workerId } = await params
    const ctx = await getWorkspaceContext(workspaceSlug)
    return renderPayslipPdf(
      await readPayslipPdfDataUseCase(ctx, { payRunId, workerId })
    )
  })
}
