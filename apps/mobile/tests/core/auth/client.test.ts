import { afterEach, expect, it, vi } from "vitest"
import {
  AccessError,
  deleteAccount,
  LockedError,
  listWorkspaces,
  loadWorkspace,
  preferredWorkspace,
  rememberWorkspace,
  requestAccess,
  SessionError,
  signIn,
  signInWithSocial,
  signOut,
} from "@/core/auth/client"

const store = vi.hoisted(() => new Map<string, string>())
vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: (k: string) => store.get(k),
  setItemAsync: async (k: string, v: string) => store.set(k, v),
  deleteItemAsync: (k: string) => store.delete(k),
}))
vi.mock("expo-file-system", () => import("../file-system"))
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
it("says why a locked workspace will not open", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(
    Response.json(
      { error: "This workspace is locked.", locked: true },
      { status: 403 }
    )
  )
  const refusal = await loadWorkspace("site").catch((error) => error)
  expect(refusal).toBeInstanceOf(LockedError)
  expect(refusal).toMatchObject({
    slug: "site",
    message: "This workspace is locked.",
  })
})
it("never accepts a payload for a different workspace", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(
    Response.json({
      name: "Other",
      role: "owner",
      userName: "Alex",
      userEmail: "alex@example.com",
      signInMethods: ["credential"],
      canManageProjects: true,
      canRecordExpenses: true,
      slug: "other",
      viaGrant: false,
      grantExpiresAt: null,
      projects: [],
      canInvite: false,
      members: [],
      invitations: [],
      expenses: [],
      suppliers: [],
    })
  )
  await expect(loadWorkspace("site")).rejects.toThrow(AccessError)
})

it("opens a workspace from a server that doesn't send photos yet", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(
    Response.json({
      name: "Site",
      role: "owner",
      userName: "Alex",
      userEmail: "alex@example.com",
      signInMethods: ["google"],
      canManageProjects: true,
      canRecordExpenses: true,
      slug: "site",
      viaGrant: false,
      grantExpiresAt: null,
      projects: [],
      canInvite: false,
      members: [{ id: "m", name: "Alex", role: "owner" }],
      invitations: [],
      expenses: [],
      suppliers: [],
    })
  )
  await expect(loadWorkspace("site")).resolves.toMatchObject({
    userImage: null,
    members: [{ id: "m", image: null }],
  })
})

it("only restores accessible workspaces for the same account", async () => {
  const email = "one@example.com"
  const workspaces = ["site", "yard"].map((slug) => ({
    slug,
    organizationName: slug,
    role: "owner" as const,
    viaGrant: false,
  }))
  await rememberWorkspace(email, "yard")
  expect(await preferredWorkspace({ email, workspaces })).toBe("yard")
  expect(
    await preferredWorkspace({ email: "two@example.com", workspaces })
  ).toBeUndefined()
  expect(await preferredWorkspace({ email, workspaces: [] })).toBeUndefined()
  expect(
    await preferredWorkspace({ email, workspaces: workspaces.slice(0, 1) })
  ).toBe("site")
  await rememberWorkspace(email, "removed")
  expect(await preferredWorkspace({ email, workspaces })).toBeUndefined()
})
it("only shows pending approval after creation", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 201 }))
    .mockResolvedValueOnce(
      Response.json({ error: "Already pending" }, { status: 409 })
    )
  vi.stubGlobal("fetch", fetch)
  const values = {
    email: "one@example.com",
    companyName: "Site",
    fullName: "Test User",
  }
  await requestAccess(values)
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: "POST",
    body: JSON.stringify(values),
    credentials: "omit",
  })
  await expect(requestAccess(values)).rejects.toThrow("Already pending")
  expect(store.size).toBe(0)
})
it("signs in with Google and Apple ID tokens and stores the signed bearer token", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { headers: { "set-auth-token": "google-signed" } })
    )
    .mockResolvedValueOnce(
      new Response(null, { headers: { "set-auth-token": "apple-signed" } })
    )
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
  vi.stubGlobal("fetch", fetch)

  await signInWithSocial({ provider: "google", idToken: "g-jwt" })
  expect([...store.values()]).toEqual(["google-signed"])
  expect(fetch.mock.calls[0]?.[0]).toMatch(/\/api\/auth\/sign-in\/social$/)
  expect(fetch.mock.calls[0]?.[1]).toMatchObject({
    method: "POST",
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      "x-zimba-client": "mobile",
    },
    body: JSON.stringify({ provider: "google", idToken: { token: "g-jwt" } }),
  })

  await signInWithSocial({
    provider: "apple",
    idToken: "a-jwt",
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
  })
  expect([...store.values()]).toEqual(["apple-signed"])
  expect(fetch.mock.calls[1]?.[1]).toMatchObject({
    body: JSON.stringify({
      provider: "apple",
      idToken: {
        token: "a-jwt",
        user: {
          name: { firstName: "Jane", lastName: "Doe" },
          email: "jane@example.com",
        },
      },
    }),
  })

  await expect(
    signInWithSocial({ provider: "google", idToken: "bad" })
  ).rejects.toThrow(SessionError)
})
it("forgets the session after deleting the account, and keeps it when the server refuses", async () => {
  const fetch = setup()
  await signIn("member@example.com", "password")
  await rememberWorkspace("member@example.com", "site")
  fetch.mockResolvedValueOnce(
    Response.json(
      { error: "Team Builders has other members." },
      { status: 409 }
    )
  )
  await expect(deleteAccount()).rejects.toThrow(
    "Team Builders has other members."
  )
  expect(store.size).toBe(2)
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  await deleteAccount()
  expect(fetch.mock.calls[2]?.[1]).toMatchObject({
    method: "DELETE",
    headers: { Authorization: "Bearer signed" },
  })
  expect(store.size).toBe(0)
})
