import { afterEach, expect, it, vi } from "vitest"
import {
  AccessError,
  listWorkspaces,
  loadWorkspace,
  SessionError,
  signIn,
  signOut,
} from "@/core/auth/client"

const store = vi.hoisted(() => new Map<string, string>())
vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: (k: string) => store.get(k),
  setItemAsync: (k: string, v: string) => store.set(k, v),
  deleteItemAsync: (k: string) => store.delete(k),
}))
afterEach(() => {
  store.clear()
  vi.unstubAllGlobals()
})
function setup() {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { headers: { "set-auth-token": "signed" } })
    )
  vi.stubGlobal("fetch", fetch)
  return fetch
}
it("stores only a signed session and clears it after expiry", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  expect([...store.values()]).toEqual(["signed"])
  fetch.mockResolvedValueOnce(new Response(null, { status: 401 }))
  await expect(listWorkspaces()).rejects.toThrow(SessionError)
  expect(store.size).toBe(0)
  expect(fetch.mock.calls[1]?.[1]).toMatchObject({
    credentials: "omit",
    headers: { Authorization: "Bearer signed" },
  })
})
it("retains a session on denied workspace access and clears it even when remote logout fails", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(loadWorkspace("other")).rejects.toThrow(AccessError)
  expect(store.size).toBe(1)
  fetch.mockRejectedValueOnce(new Error("offline"))
  await expect(signOut()).rejects.toThrow("offline")
  expect(store.size).toBe(0)
})
it("never accepts a payload for a different workspace", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(
    Response.json({
      name: "Other",
      slug: "other",
      viaGrant: false,
      grantExpiresAt: null,
      projects: [],
      members: [],
      expenses: [],
      suppliers: [],
    })
  )
  await expect(loadWorkspace("site")).rejects.toThrow(AccessError)
})
