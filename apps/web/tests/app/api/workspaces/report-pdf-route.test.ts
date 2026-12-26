import { readReportQuery, reportQuery } from "@workspace/api/schemas"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET as getMobile } from "@/app/api/mobile/report/route"
import { GET as getWeb } from "@/app/api/workspaces/[workspaceSlug]/reports/pdf/route"

const backend = vi.hoisted(() => ({
  getWorkspaceContext: vi.fn(),
  mobileSession: vi.fn(),
  resolveWorkspace: vi.fn(),
  readProjectReportUseCase: vi.fn(),
  renderProjectReportPdf: vi.fn(),
}))
vi.mock("server-only", () => ({}))
vi.mock("@workspace/api", async () => ({
  ...backend,
  ...(await vi.importActual<object>("@workspace/api/schemas")),
}))
vi.mock("@workspace/transactional/pdf", () => backend)
vi.mock("@/core/auth/workspace-context", () => backend)
vi.mock("@/core/auth/mobile-session", () => backend)

const ctx = { organizationId: "org" }
const query = reportQuery({
  projectId: "p",
  from: null,
  to: "2026-12-26",
  sections: ["payroll", "payslips"],
})

describe("project report PDF routes", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    backend.getWorkspaceContext.mockResolvedValue(ctx)
    backend.resolveWorkspace.mockResolvedValue(ctx)
    backend.mobileSession.mockResolvedValue({ user: { id: "u" } })
    backend.renderProjectReportPdf.mockResolvedValue(new Uint8Array([1]))
  })

  it("asks the same report of the use case from web and mobile", async () => {
    const web = await getWeb(
      new Request(`https://test.example.com/?${query}`),
      {
        params: Promise.resolve({ workspaceSlug: "site" }),
      }
    )
    const mobile = await getMobile(
      new Request(`https://test.example.com/?slug=site&${query}`)
    )
    expect([web.status, mobile.status]).toEqual([200, 200])
    expect(web.headers.get("content-type")).toBe("application/pdf")
    expect(backend.getWorkspaceContext).toHaveBeenCalledWith("site")
    expect(backend.resolveWorkspace).toHaveBeenCalledWith("u", "site")
    for (const call of backend.readProjectReportUseCase.mock.calls)
      expect(call).toEqual([ctx, readReportQuery(query)])
    expect(backend.readProjectReportUseCase).toHaveBeenCalledTimes(2)
  })

  it("needs a session on mobile", async () => {
    backend.mobileSession.mockResolvedValue(null)
    const response = await getMobile(
      new Request(`https://test.example.com/?slug=site&${query}`)
    )
    expect(response.status).toBe(401)
    expect(backend.readProjectReportUseCase).not.toHaveBeenCalled()
  })
})
