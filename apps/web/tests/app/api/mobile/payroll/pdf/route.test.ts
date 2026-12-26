import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/mobile/payroll/pdf/route"

const backend = vi.hoisted(() => ({
  mobileSession: vi.fn(),
  resolveWorkspace: vi.fn(),
  readPayRunPdfDataUseCase: vi.fn(),
  readPayslipPdfDataUseCase: vi.fn(),
  renderPayrollSheetPdf: vi.fn(),
  renderPayslipPdf: vi.fn(),
}))
vi.mock("server-only", () => ({}))
vi.mock("@workspace/api", () => backend)
vi.mock("@workspace/transactional/pdf", () => backend)
vi.mock("@/core/auth/mobile-session", () => backend)

const ctx = { organizationId: "org" }
const get = (query: string) =>
  GET(new Request(`https://test.example.com/api/mobile/payroll/pdf?${query}`))
const pdf = (text: string) => new TextEncoder().encode(text)

describe("mobile payroll PDF", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    backend.mobileSession.mockResolvedValue({ user: { id: "u" } })
    backend.resolveWorkspace.mockResolvedValue(ctx)
    backend.renderPayrollSheetPdf.mockResolvedValue(pdf("sheet"))
    backend.renderPayslipPdf.mockResolvedValue(pdf("payslip"))
  })

  it("asks for a sign-in before reading anything", async () => {
    backend.mobileSession.mockResolvedValue(null)
    expect((await get("slug=site&payRunId=r")).status).toBe(401)
    expect(backend.resolveWorkspace).not.toHaveBeenCalled()
  })

  it("sends the group sheet, uncached", async () => {
    const response = await get("slug=site&payRunId=r")
    expect(await response.text()).toBe("sheet")
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(backend.resolveWorkspace).toHaveBeenCalledWith("u", "site")
    expect(backend.readPayRunPdfDataUseCase).toHaveBeenCalledWith(ctx, {
      payRunId: "r",
    })
  })

  it("sends one worker's payslip", async () => {
    const response = await get("slug=site&payRunId=r&workerId=w")
    expect(await response.text()).toBe("payslip")
    expect(backend.readPayslipPdfDataUseCase).toHaveBeenCalledWith(ctx, {
      payRunId: "r",
      workerId: "w",
    })
  })

  it("explains a refusal without sending a PDF", async () => {
    backend.readPayRunPdfDataUseCase.mockRejectedValue(
      Object.assign(new Error("This pay run was not found."), {
        name: "ApplicationError",
        code: "NOT_FOUND",
      })
    )
    const response = await get("slug=site&payRunId=other")
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({
      error: "This pay run was not found.",
    })
  })
})
