import { ApplicationError } from "@workspace/api"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { GET, POST } from "@/app/api/mobile/expenses/route"

const backend = vi.hoisted(() => ({
  session: vi.fn(),
  resolveWorkspace: vi.fn(),
  changeMobileExpenseUseCase: vi.fn(),
  mobileDocument: vi.fn(),
  after: vi.fn(),
  generateDocumentsInBackground: vi.fn(),
  requireExpenseWriter: vi.fn(),
  recordUploadedFileUseCase: vi.fn(),
  uploadFiles: vi.fn(),
}))
vi.mock("@/core/auth/mobile-session", () => ({
  mobileSession: backend.session,
}))
vi.mock("@workspace/api", () => ({
  ...backend,
  ApplicationError: class extends Error {
    constructor(
      readonly code: string,
      message?: string
    ) {
      super(message)
    }
  },
}))
vi.mock("@/core/documents/service", () => backend)
vi.mock("@/core/shared/env", () => ({ env: {} }))
vi.mock("next/server", () => ({ after: backend.after }))
vi.mock("uploadthing/server", () => ({
  UTApi: class {
    uploadFiles = backend.uploadFiles
  },
  UTFile: class {},
}))
const url = "https://example.com/api/mobile/expenses?slug=site"
const ctx = { organizationId: "resolved" }
beforeEach(() => {
  vi.resetAllMocks()
  backend.session.mockResolvedValue({ user: { id: "me" } })
  backend.resolveWorkspace.mockResolvedValue(ctx)
})
afterEach(() => vi.restoreAllMocks())
const save = () => POST(new Request(url, { method: "POST", body: "{}" }))
it("logs the cause of an unexpected save failure without exposing it", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  backend.changeMobileExpenseUseCase.mockRejectedValue(new Error("db is down"))
  const response = await save()
  expect(response.status).toBe(500)
  expect(await response.text()).toBe("")
  expect(log).toHaveBeenCalledWith(
    "Zimba operation failed",
    expect.objectContaining({
      operation: "mobile.expenses",
      cause: expect.objectContaining({ message: "db is down" }),
    })
  )
})
it("explains a rejected save without logging it as a failure", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  backend.changeMobileExpenseUseCase.mockRejectedValue(
    new ApplicationError("CONFLICT", "Already saved.")
  )
  const response = await save()
  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({ error: "Already saved." })
  expect(log).not.toHaveBeenCalled()
})
it("explains how to save when the receipt photo can't be stored", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  backend.uploadFiles.mockResolvedValue({
    data: null,
    error: { code: "UPLOAD_FAILED", message: "Failed to upload file" },
  })
  const body = new FormData()
  body.append("photo", new File([new Uint8Array([255, 216, 255])], "r.jpg"))
  const response = await POST(new Request(url, { method: "POST", body }))
  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({
    error: expect.stringContaining("Remove the photo"),
  })
  expect(backend.recordUploadedFileUseCase).not.toHaveBeenCalled()
  expect(log).toHaveBeenCalledWith(
    "Zimba operation failed",
    expect.objectContaining({ operation: "mobile.expenses.upload" })
  )
})
it("requires a mobile session for document access", async () => {
  backend.session.mockResolvedValue(null)
  expect((await GET(new Request(url))).status).toBe(401)
  expect(backend.mobileDocument).not.toHaveBeenCalled()
})
it("renders a private PDF for the resolved workspace", async () => {
  backend.mobileDocument.mockResolvedValue(new Uint8Array([1, 2]))
  const response = await GET(new Request(url + "&type=voucher&id=p"))
  expect(response.headers.get("cache-control")).toContain("no-store")
  expect(response.headers.get("content-type")).toBe("application/pdf")
  expect(backend.mobileDocument).toHaveBeenCalledWith(ctx, "p", true)
})
it("schedules documents after a successful payment", async () => {
  backend.changeMobileExpenseUseCase.mockResolvedValue({
    id: "p",
    paymentId: "p",
    receiptId: "r",
  })
  const body = { action: "payment" }
  const response = await POST(
    new Request(url, { method: "POST", body: JSON.stringify(body) })
  )
  expect(await response.json()).toEqual({ id: "p" })
  expect(backend.resolveWorkspace).toHaveBeenCalledWith("me", "site")
  expect(backend.changeMobileExpenseUseCase).toHaveBeenCalledWith(ctx, body)
  const scheduled = backend.after.mock.calls[0]?.[0]
  expect(scheduled).toBeTypeOf("function")
  await scheduled()
  expect(backend.generateDocumentsInBackground).toHaveBeenCalledWith({
    ctx,
    paymentId: "p",
    receiptId: "r",
    force: true,
  })
})
