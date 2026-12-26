import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET as getPayslip } from "@/app/api/workspaces/[workspaceSlug]/payroll/pay-runs/[payRunId]/payslips/[workerId]/pdf/route"
import { GET as getSheet } from "@/app/api/workspaces/[workspaceSlug]/payroll/pay-runs/[payRunId]/pdf/route"

const backend = vi.hoisted(() => ({
  getWorkspaceContext: vi.fn(),
  readPayRunPdfDataUseCase: vi.fn(),
  readPayslipPdfDataUseCase: vi.fn(),
  renderPayrollSheetPdf: vi.fn(),
  renderPayslipPdf: vi.fn(),
}))
vi.mock("server-only", () => ({}))
vi.mock("@workspace/api", () => backend)
vi.mock("@workspace/transactional/pdf", () => backend)
vi.mock("@/core/auth/workspace-context", () => backend)

const ctx = { organizationId: "org" }
const request = new Request("https://test.example.com")

describe("web payroll PDFs", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    backend.getWorkspaceContext.mockResolvedValue(ctx)
    backend.renderPayrollSheetPdf.mockResolvedValue(new Uint8Array([1]))
    backend.renderPayslipPdf.mockResolvedValue(new Uint8Array([2]))
  })

  it("reads the pay run in the workspace the URL names", async () => {
    const params = Promise.resolve({ workspaceSlug: "site", payRunId: "r" })
    const response = await getSheet(request, { params })
    expect(response.status).toBe(200)
    expect(backend.getWorkspaceContext).toHaveBeenCalledWith("site")
    expect(backend.readPayRunPdfDataUseCase).toHaveBeenCalledWith(ctx, {
      payRunId: "r",
    })
  })

  it("reads one payslip", async () => {
    const params = Promise.resolve({
      workspaceSlug: "site",
      payRunId: "r",
      workerId: "w",
    })
    expect((await getPayslip(request, { params })).status).toBe(200)
    expect(backend.readPayslipPdfDataUseCase).toHaveBeenCalledWith(ctx, {
      payRunId: "r",
      workerId: "w",
    })
  })
})
