import { expect, it, vi } from "vitest"
import { POST } from "@/app/api/mobile/applications/route"
import { submitApplication } from "@/core/organizations/submit-application"

vi.mock("@/core/organizations/submit-application", () => ({
  submitApplication: vi.fn(),
}))
vi.mock("@workspace/api", () => ({ ApplicationError: class extends Error {} }))
function send(body: string) {
  return POST(
    new Request("https://example.com/api/mobile/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    })
  )
}
it("rejects malformed requests before submitting", async () => {
  expect((await send("{")).status).toBe(400)
  expect(submitApplication).not.toHaveBeenCalled()
})
it("passes company details to the same submission flow as the website", async () => {
  const application = {
    fullName: "Alex Smith",
    email: "alex@example.com",
    companyName: "Builders",
    teamSize: "11–50 people",
    phone: "+256",
    useCase: "Two apartment blocks",
  }
  expect((await send(JSON.stringify(application))).status).toBe(201)
  expect(submitApplication).toHaveBeenCalledWith(application)
})
it("keeps internal errors out of the response", async () => {
  vi.mocked(submitApplication).mockRejectedValueOnce(
    new Error("internal failure")
  )
  const response = await send("{}")
  expect(response.status).toBe(500)
  expect(await response.text()).toBe("")
})
