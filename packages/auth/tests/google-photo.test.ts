import { beforeEach, expect, it, vi } from "vitest"

const updateUserImage = vi.hoisted(() => vi.fn())
vi.mock("@workspace/db", () => ({ db: {} }))
vi.mock("@workspace/db/auth", () => ({ updateUserImage }))

import { syncGooglePhoto } from "../src/google-photo"

const token = (claims: object) =>
  `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`
const google = { providerId: "google", userId: "u" }
const photo = "https://lh3.googleusercontent.com/a/photo=s96-c"

beforeEach(() => {
  updateUserImage.mockReset()
})

it("saves the photo from a Google sign-in", async () => {
  await syncGooglePhoto({ ...google, idToken: token({ picture: photo }) })
  expect(updateUserImage).toHaveBeenCalledWith({}, "u", photo)
})

it.each([
  ["Google sent no photo", { ...google, idToken: token({}) }],
  [
    "the account isn't Google",
    { ...google, providerId: "apple", idToken: token({ picture: photo }) },
  ],
  ["there is no token", { ...google, idToken: null }],
])("leaves the photo alone when %s", async (_, account) => {
  await syncGooglePhoto(account)
  expect(updateUserImage).not.toHaveBeenCalled()
})

it("never blocks the sign-in", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
  updateUserImage.mockRejectedValue(new Error("offline"))
  await expect(
    syncGooglePhoto({ ...google, idToken: token({ picture: photo }) })
  ).resolves.toBeUndefined()
  await expect(
    syncGooglePhoto({ ...google, idToken: "not-a-token" })
  ).resolves.toBeUndefined()
  expect(log).toHaveBeenCalledTimes(2)
})
