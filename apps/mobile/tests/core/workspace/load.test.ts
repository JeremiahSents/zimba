import { beforeEach, expect, it, vi } from "vitest"
import * as client from "@/core/auth/client"
import {
  cachedWorkspace,
  latestWins,
  launch,
  resumeAccount,
  startLoad,
} from "@/core/workspace/load"
import { payrollData, workspaceData } from "../data"

vi.mock("@/core/auth/client", () => {
  class AccessError extends Error {}
  return {
    AccessError,
    LockedError: class extends AccessError {},
    hasSession: vi.fn(),
    listWorkspaces: vi.fn(),
    loadPayroll: vi.fn(),
    loadWorkspace: vi.fn(),
    preferredWorkspace: vi.fn(),
    rememberWorkspace: vi.fn(),
    savedWorkspaceSlug: vi.fn(),
    snapshots: { read: vi.fn() },
  }
})
const mocked = vi.mocked(client)
const account = { email: "one@example.com", workspaces: [] }
beforeEach(() => {
  vi.resetAllMocks()
  mocked.hasSession.mockResolvedValue(true)
  mocked.savedWorkspaceSlug.mockResolvedValue("site")
  mocked.listWorkspaces.mockResolvedValue(account)
  mocked.preferredWorkspace.mockResolvedValue("yard")
  mocked.loadWorkspace.mockImplementation(async (slug) => workspaceData(slug))
  mocked.loadPayroll.mockResolvedValue(payrollData)
})

function deferred() {
  let resolve = (_: string) => {}
  let reject = (_: Error) => {}
  const promise = new Promise<string>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

it("shows the newest load, whatever order they land in", async () => {
  const settle = latestWins<string>()
  const shown: string[] = []
  const failed = vi.fn()
  const old = deferred()
  const following = settle(
    startLoad(old.promise),
    (data) => shown.push(data),
    failed
  )
  await settle(
    startLoad(Promise.resolve("saved")),
    (data) => shown.push(data),
    failed
  )
  old.resolve("before the save")
  await following
  expect(shown).toEqual(["saved"])
  expect(failed).not.toHaveBeenCalled()
})

it("orders loads by when they started, not by when they are followed", async () => {
  const settle = latestWins<string>()
  const shown: string[] = []
  const background = startLoad(Promise.resolve("before the save"))
  const save = startLoad(Promise.resolve("saved"))
  await settle(save, (data) => shown.push(data), vi.fn())
  await settle(background, (data) => shown.push(data), vi.fn())
  expect(shown).toEqual(["saved"])
})

it("reports only the newest failure", async () => {
  const settle = latestWins<string>()
  const failed = vi.fn()
  const old = startLoad(Promise.reject<string>(new Error("old")))
  const newest = startLoad(Promise.reject<string>(new Error("newest")))
  await Promise.all([
    settle(old, vi.fn(), failed),
    settle(newest, vi.fn(), failed),
  ])
  expect(failed.mock.calls).toEqual([[new Error("newest")]])
})

it("keeps the newest failure when an older load succeeds after it", async () => {
  const settle = latestWins<string>()
  const onData = vi.fn()
  const onError = vi.fn()
  const old = deferred()
  const following = settle(startLoad(old.promise), onData, onError)
  await settle(startLoad(Promise.reject(new Error("offline"))), onData, onError)
  old.resolve("before the save")
  await following
  expect(onError.mock.calls).toEqual([[new Error("offline")]])
  expect(onData).not.toHaveBeenCalled()
})

it.each([
  "succeeds",
  "fails",
])("holds a failed load until the newer one %s", async (outcome) => {
  const settle = latestWins<string>()
  const onData = vi.fn()
  const onError = vi.fn()
  const resolved = vi.fn()
  const newer = deferred()
  const old = settle(
    startLoad(Promise.reject(new Error("old"))),
    onData,
    onError
  ).then(resolved)
  void settle(startLoad(newer.promise), onData, onError)
  await new Promise((resolve) => setTimeout(resolve))
  expect(resolved).not.toHaveBeenCalled()
  if (outcome === "succeeds") newer.resolve("saved")
  else newer.reject(new Error("newer"))
  await old
  expect(onData.mock.calls).toEqual(outcome === "succeeds" ? [["saved"]] : [])
  expect(onError.mock.calls).toEqual(
    outcome === "succeeds" ? [] : [[new Error("newer")]]
  )
})

it("opens the saved workspace without listing workspaces", async () => {
  const screen = await launch()
  expect(screen).toMatchObject({ kind: "ready", data: { slug: "site" } })
  expect(mocked.listWorkspaces).not.toHaveBeenCalled()
  expect(mocked.loadPayroll.mock.calls).toEqual([["site"]])
})

it("starts payroll without waiting for the workspace", async () => {
  mocked.loadWorkspace.mockReturnValue(new Promise(() => {}))
  void launch()
  await vi.waitFor(() =>
    expect(mocked.loadPayroll).toHaveBeenCalledWith("site")
  )
})

it("lists workspaces without a saved one, and remembers what opened", async () => {
  mocked.savedWorkspaceSlug.mockResolvedValue(undefined)
  expect(await launch()).toMatchObject({ data: { slug: "yard" } })
  expect(mocked.rememberWorkspace).toHaveBeenCalledWith(account.email, "yard")
})

it("lists workspaces when the saved one refuses access, but not when offline", async () => {
  mocked.loadWorkspace.mockRejectedValueOnce(new client.AccessError())
  expect(await launch()).toMatchObject({ data: { slug: "yard" } })
  mocked.listWorkspaces.mockClear()
  mocked.loadWorkspace.mockRejectedValueOnce(new Error("offline"))
  await expect(launch()).rejects.toThrow("offline")
  expect(mocked.listWorkspaces).not.toHaveBeenCalled()
})

it("reports a locked workspace instead of looking for another", async () => {
  const locked = new client.LockedError("Locked.", "site")
  mocked.loadWorkspace.mockRejectedValue(locked)
  await expect(launch()).rejects.toBe(locked)
  expect(mocked.listWorkspaces).not.toHaveBeenCalled()
})

it("asks which workspace to open when none is preferred", async () => {
  mocked.preferredWorkspace.mockResolvedValue(undefined)
  expect(await resumeAccount()).toEqual({ kind: "picker", account })
  expect(mocked.loadPayroll).not.toHaveBeenCalled()
})

it("asks for sign-in without a session", async () => {
  mocked.hasSession.mockResolvedValue(false)
  expect(await launch()).toEqual({ kind: "login", message: "" })
  expect(await cachedWorkspace()).toBeNull()
  expect(mocked.snapshots.read).not.toHaveBeenCalled()
})

it("uses a snapshot only while temporary access lasts", async () => {
  const read = vi.mocked(client.snapshots.read)
  read.mockReturnValue(workspaceData("site"))
  expect(await cachedWorkspace()).toMatchObject({ slug: "site" })
  read.mockReturnValue(
    workspaceData("site", {
      grantExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    })
  )
  expect(await cachedWorkspace()).toMatchObject({ slug: "site" })
  read.mockReturnValue(
    workspaceData("site", {
      grantExpiresAt: new Date(Date.now() - 1).toISOString(),
    })
  )
  expect(await cachedWorkspace()).toBeNull()
})
