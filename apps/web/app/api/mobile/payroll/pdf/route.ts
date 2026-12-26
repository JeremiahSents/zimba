import {
  readPayRunPdfDataUseCase,
  readPayslipPdfDataUseCase,
  resolveWorkspace,
} from "@workspace/api"
import {
  renderPayrollSheetPdf,
  renderPayslipPdf,
} from "@workspace/transactional/pdf"
import { mobileSession } from "@/core/auth/mobile-session"
import { unauthorized, validationError } from "@/core/shared/errors"
import { pdfResponse } from "@/core/shared/pdf-response"

/** The group sheet for a pay run, or one worker's payslip when `workerId` is given. */
export function GET(request: Request) {
  return pdfResponse("payroll.mobilePdf", async () => {
    const session = await mobileSession(request)
    if (!session) unauthorized()
    const params = new URL(request.url).searchParams
    const slug = params.get("slug")
    if (!slug) validationError("Choose a workspace.")
    const ctx = await resolveWorkspace(session.user.id, slug)
    const payRunId = params.get("payRunId")
    const workerId = params.get("workerId")
    return workerId
      ? renderPayslipPdf(
          await readPayslipPdfDataUseCase(ctx, { payRunId, workerId })
        )
      : renderPayrollSheetPdf(await readPayRunPdfDataUseCase(ctx, { payRunId }))
  })
}
