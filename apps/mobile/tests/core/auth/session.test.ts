import { beforeEach, expect, it, vi } from "vitest"
import { payrollData, workspaceData } from "../data"
import type * as fileSystem from "../file-system"

const store = vi.hoisted(() => new Map<string, string>())
const reads = vi.hoisted(() => vi.fn())
vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => {
    reads(k)
    return store.get(k) ?? null
  },
  setItemAsync: async (k: string, v: string) => store.set(k, v),
  deleteItemAsync: async (k: string) => store.delete(k),
}))
vi.mock("expo-file-system", () => import("../file-system"))

const tokenKey = "zimba.session.https___app_zimba_digital"
const preferenceKey = `${tokenKey}.workspace`
const fetch = vi.fn()
let client: typeof import("@/core/auth/client")
let files: typeof fileSystem.files

beforeEach(async () => {
  store.clear()
  reads.mockClear()
  fetch.mockReset()
  vi.stubGlobal("fetch", fetch)
  store.set(tokenKey, "signed")
  vi.resetModules()
  client = await import("@/core/auth/client")
  const disk: unknown = await import("expo-file-system")
  files = (disk as typeof fileSystem).files
  files.clear()
})
const status = (code: number) => new Response(null, { status: code })
async function loadBoth() {
  fetch.mockImplementation(async (url: string) =>
    Response.json(
      url.includes("/payroll") ? payrollData : workspaceData("site")
    )
  )
  await Promise.all([client.loadWorkspace("site"), client.loadPayroll("site")])
  fetch.mockReset()
}

it("reads the stored token once, even for parallel requests", async () => {
  await loadBoth()
  await loadBoth()
  expect(await client.hasSession()).toBe(true)
  expect(reads.mock.calls).toEqual([[tokenKey]])
})

it("reads the token again after SecureStore failed", async () => {
  reads.mockImplementationOnce(() => {
    throw new Error("Locked")
  })
  await expect(client.hasSession()).rejects.toThrow("Locked")
  expect(await client.hasSession()).toBe(true)
})

it("sends the new token after signing in again", async () => {
  await loadBoth()
  fetch.mockResolvedValueOnce(status(200))
  await client.signOut()
  expect(await client.hasSession()).toBe(false)
  fetch.mockResolvedValueOnce(
    new Response(null, { headers: { "set-auth-token": "second" } })
  )
  await client.signIn("member@example.com", "password")
  fetch.mockResolvedValueOnce(Response.json(workspaceData("site")))
  await client.loadWorkspace("site")
  expect(fetch.mock.lastCall?.[1].headers).toEqual({
    Authorization: "Bearer second",
  })
})

it("forgets the token, workspace preference and snapshots before an offline sign-out fails", async () => {
  await client.rememberWorkspace("member@example.com", "site")
  await loadBoth()
  expect(files.size).toBe(2)
  fetch.mockImplementationOnce(async () => {
    expect(files.size).toBe(0)
    expect(store.has(tokenKey)).toBe(false)
    expect(store.has(preferenceKey)).toBe(false)
    throw new Error("offline")
  })
  await expect(client.signOut()).rejects.toThrow("offline")
  expect(await client.hasSession()).toBe(false)
  expect(await client.savedWorkspaceSlug()).toBeUndefined()
})

it("forgets everything once the account is deleted", async () => {
  await client.rememberWorkspace("member@example.com", "site")
  await loadBoth()
  fetch.mockResolvedValueOnce(status(204))
  await client.deleteAccount()
  expect(await client.hasSession()).toBe(false)
  expect(store.size).toBe(0)
  expect(files.size).toBe(0)
})

it.each<[string, () => Promise<unknown>]>([
  ["listWorkspaces", () => client.listWorkspaces()],
  ["loadWorkspace", () => client.loadWorkspace("site")],
  ["loadPayroll", () => client.loadPayroll("site")],
  ["inviteMember", () => client.inviteMember("site", { email: "", role: "" })],
  ["saveExpenseChange", () => client.saveExpenseChange("site", new FormData())],
  [
    "expenseRequest",
    () => client.expenseRequest("site", { pdf: "id", voucher: false }),
  ],
  ["downloadPayrollPdf", () => client.downloadPayrollPdf("site", "run")],
  ["deleteAccount", () => client.deleteAccount()],
])("ends the session when %s gets a 401", async (_, call) => {
  await client.rememberWorkspace("member@example.com", "site")
  await loadBoth()
  fetch.mockResolvedValueOnce(status(401))
  await expect(call()).rejects.toThrow(client.SessionError)
  expect(await client.hasSession()).toBe(false)
  expect(store.has(tokenKey)).toBe(false)
  expect(store.has(preferenceKey)).toBe(false)
  expect(files.size).toBe(0)
})

it("ends the session once when parallel requests both get a 401", async () => {
  fetch.mockImplementation(async () => status(401))
  const results = await Promise.allSettled([
    client.loadWorkspace("site"),
    client.loadPayroll("site"),
  ])
  for (const result of results)
    expect(result).toMatchObject({
      status: "rejected",
      reason: expect.any(client.SessionError),
    })
  expect(await client.hasSession()).toBe(false)
})

it("ignores responses that belong to an earlier session", async () => {
  const late: ((response: Response) => void)[] = []
  fetch.mockImplementation(() => new Promise((resolve) => late.push(resolve)))
  const workspace = client.loadWorkspace("site")
  const payroll = client.loadPayroll("site")
  await vi.waitFor(() => expect(late).toHaveLength(2))
  fetch.mockReset()
  fetch.mockResolvedValueOnce(status(200))
  await client.signOut()
  fetch.mockResolvedValueOnce(
    new Response(null, { headers: { "set-auth-token": "second" } })
  )
  await client.signIn("member@example.com", "password")
  late[0](Response.json(workspaceData("site")))
  late[1](status(401))
  await workspace
  await expect(payroll).rejects.toThrow(client.SessionError)
  expect(files.size).toBe(0)
  expect(store.get(tokenKey)).toBe("second")
  expect(await client.hasSession()).toBe(true)
})

it("drops a workspace's snapshots when access is refused", async () => {
  await loadBoth()
  client.snapshots.write("payroll", "yard", payrollData)
  fetch.mockResolvedValueOnce(status(403))
  await expect(client.loadWorkspace("site")).rejects.toThrow(client.AccessError)
  expect(client.snapshots.read("workspace", "site")).toBeNull()
  expect(client.snapshots.read("payroll", "site")).toBeNull()
  expect(client.snapshots.read("payroll", "yard")).toEqual(payrollData)
})

it("keeps the snapshots when the server can't be reached", async () => {
  await loadBoth()
  fetch.mockRejectedValueOnce(new Error("offline"))
  await expect(client.loadWorkspace("site")).rejects.toThrow("offline")
  expect(client.snapshots.read("workspace", "site")?.slug).toBe("site")
})

it("reads the saved workspace without a request", async () => {
  expect(await client.savedWorkspaceSlug()).toBeUndefined()
  await client.rememberWorkspace("member@example.com", "site")
  expect(await client.savedWorkspaceSlug()).toBe("site")
  for (const corrupt of ["{", "null", "[]", '{"slug":4}', '{"slug":""}']) {
    store.set(preferenceKey, corrupt)
    expect(await client.savedWorkspaceSlug()).toBeUndefined()
  }
  expect(fetch).not.toHaveBeenCalled()
})
