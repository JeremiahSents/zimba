import { beforeEach, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  deleteOwnAccountUseCase: vi.fn(),
  deleteFiles: vi.fn(),
}))
vi.mock("@workspace/api", () => ({
  deleteOwnAccountUseCase: mocks.deleteOwnAccountUseCase,
  ApplicationError: class ApplicationError extends Error {
    constructor(
      readonly code: string,
      message?: string
    ) {
      super(message)
    }
  },
}))
vi.mock("@/core/auth/mobile-session", () => ({ mobileSession: mocks.session }))
vi.mock("@/core/shared/env", () => ({ env: { UPLOADTHING_TOKEN: "token" } }))
vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }))
vi.mock("uploadthing/server", () => ({
  UTApi: class {
    deleteFiles = mocks.deleteFiles
  },
}))

import { ApplicationError } from "@workspace/api"
import { DELETE } from "@/app/api/mobile/account/route"

const call = () =>
  DELETE(new Request("https://test.example.com/api/mobile/account"))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.session.mockResolvedValue({ user: { id: "user-1" } })
})

it("rejects a request without a mobile session", async () => {
  mocks.session.mockResolvedValue(null)
  expect((await call()).status).toBe(401)
  expect(mocks.deleteOwnAccountUseCase).not.toHaveBeenCalled()
})

it("deletes the caller's account and the erased workspaces' files", async () => {
  mocks.deleteOwnAccountUseCase.mockResolvedValue({ fileKeys: ["a", "b"] })
  expect((await call()).status).toBe(204)
  expect(mocks.deleteOwnAccountUseCase).toHaveBeenCalledWith({
    userId: "user-1",
  })
  expect(mocks.deleteFiles).toHaveBeenCalledWith(["a", "b"])
})

it("explains why the account can't be deleted yet", async () => {
  mocks.deleteOwnAccountUseCase.mockRejectedValue(
    new (ApplicationError as unknown as new (code: string, m: string) => Error)(
      "CONFLICT",
      "Team Builders has other members."
    )
  )
  const response = await call()
  expect(response.status).toBe(409)
  expect(await response.json()).toEqual({
    error: "Team Builders has other members.",
  })
})
