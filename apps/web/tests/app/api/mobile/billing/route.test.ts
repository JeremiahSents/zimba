import { beforeEach, describe, expect, it, vi } from "vitest"

const backend = vi.hoisted(() => ({
  ApplicationError: class extends Error {
    constructor(
      readonly code: string,
      message: string
    ) {
      super(message)
    }
  },
  checkInvoicePaymentUseCase: vi.fn(),
  getOrganizationMembershipUseCase: vi.fn(),
  startInvoicePaymentUseCase: vi.fn(),
}))
const { mobileSession } = vi.hoisted(() => ({ mobileSession: vi.fn() }))
vi.mock("@workspace/api", () => backend)
vi.mock("@/core/auth/mobile-session", () => ({ mobileSession }))

import { GET, POST } from "@/app/api/mobile/billing/route"

const url = "https://test.example.com/api/mobile/billing"
const pay = () =>
  POST(
    new Request(`${url}?slug=acme`, {
      method: "POST",
      body: JSON.stringify({ phone: "0772123456" }),
    })
  )

describe("mobile billing API", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mobileSession.mockResolvedValue({ user: { id: "u1", name: "Bruno K" } })
    backend.getOrganizationMembershipUseCase.mockResolvedValue({
      organizationId: "o1",
      organizationName: "Acme",
      role: "owner",
      locked: true,
    })
    backend.checkInvoicePaymentUseCase.mockResolvedValue(null)
  })

  it("answers members only, for the workspace they ask about", async () => {
    mobileSession.mockResolvedValueOnce(null)
    expect((await GET(new Request(`${url}?slug=acme`))).status).toBe(401)
    expect((await GET(new Request(url))).status).toBe(400)
    backend.getOrganizationMembershipUseCase.mockResolvedValueOnce(null)
    expect((await GET(new Request(`${url}?slug=other`))).status).toBe(403)
    expect(backend.checkInvoicePaymentUseCase).not.toHaveBeenCalled()
  })

  it("names the member and workspace, with no paywall once paid", async () => {
    const response = await GET(new Request(`${url}?slug=acme`))
    expect(await response.json()).toEqual({
      userName: "Bruno K",
      organizationName: "Acme",
      paywall: null,
    })
  })

  it("pays as the member's own role and passes on a refusal", async () => {
    backend.startInvoicePaymentUseCase.mockRejectedValueOnce(
      new backend.ApplicationError("CONFLICT", "A prompt is already waiting.")
    )
    const refused = await pay()
    expect(refused.status).toBe(400)
    expect(await refused.json()).toEqual({
      error: "A prompt is already waiting.",
    })
    expect(backend.startInvoicePaymentUseCase).toHaveBeenCalledWith(
      { userId: "u1", organizationId: "o1", role: "owner" },
      { phone: "0772123456" }
    )
    backend.startInvoicePaymentUseCase.mockRejectedValueOnce(
      new backend.ApplicationError("FORBIDDEN", "No")
    )
    expect((await pay()).status).toBe(403)
  })
})
