import { afterEach, expect, it, vi } from "vitest"
import { snapshotStore } from "@/core/workspace/snapshot"
import { payrollData, workspaceData } from "../data"
import { File, files } from "../file-system"

vi.mock("expo-file-system", () => import("../file-system"))
afterEach(() => {
  files.clear()
  vi.restoreAllMocks()
})
const store = snapshotStore("https://app.example.com")

it("reads back what it wrote, by workspace and kind", () => {
  store.write("workspace", "site", workspaceData("site"))
  store.write("payroll", "site", payrollData)
  store.write("workspace", "yard", workspaceData("yard"))
  expect(store.read("workspace", "site")).toEqual(workspaceData("site"))
  expect(store.read("payroll", "site")).toEqual(payrollData)
  expect(store.read("workspace", "yard")?.slug).toBe("yard")
  expect(store.read("payroll", "yard")).toBeNull()
})

it("ignores corrupt and outdated snapshots", () => {
  store.write("workspace", "site", workspaceData("site"))
  const [path] = [...files.keys()]
  files.set(path, '{"slug":"si')
  expect(store.read("workspace", "site")).toBeNull()
  files.set(path, JSON.stringify({ slug: "site", name: "Site" }))
  expect(store.read("workspace", "site")).toBeNull()
})

it("keeps servers apart", () => {
  const local = snapshotStore("http://192.168.1.2:3000")
  store.write("payroll", "site", payrollData)
  expect(local.read("payroll", "site")).toBeNull()
  local.write("payroll", "site", payrollData)
  local.clear()
  expect(store.read("payroll", "site")).toEqual(payrollData)
})

it("turns any slug into a distinct, safe file name", () => {
  const slugs = ["../site", "a/b", "a_2f_b", "A", "a", "é%2F"]
  for (const slug of slugs) store.write("workspace", slug, workspaceData(slug))
  expect(files.size).toBe(slugs.length)
  for (const path of files.keys())
    expect(path).toMatch(
      /^cache\/snapshots\/[a-z0-9_-]+\/[a-z0-9_-]+\.workspace\.json$/
    )
  for (const slug of slugs)
    expect(store.read("workspace", slug)?.slug).toBe(slug)
})

it("drops one workspace and clears them all", () => {
  for (const slug of ["site", "yard"]) {
    store.write("workspace", slug, workspaceData(slug))
    store.write("payroll", slug, payrollData)
  }
  store.drop("site")
  expect(store.read("workspace", "site")).toBeNull()
  expect(store.read("payroll", "site")).toBeNull()
  expect(store.read("payroll", "yard")).toEqual(payrollData)
  store.clear()
  expect(files.size).toBe(0)
})

it("never throws when the disk refuses", () => {
  vi.spyOn(File.prototype, "create").mockImplementation(() => {
    throw new Error("No space left")
  })
  expect(() => store.write("payroll", "site", payrollData)).not.toThrow()
  expect(store.read("payroll", "site")).toBeNull()
})
