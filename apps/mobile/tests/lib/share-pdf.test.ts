import { shareAsync } from "expo-sharing"
import { beforeEach, expect, it, vi } from "vitest"
import { sharePdfBytes } from "@/lib/share-pdf"

const disk = vi.hoisted(() => ({
  finishWrite: () => {},
  failWrite: (_: Error) => {},
  remove: vi.fn(),
}))
vi.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: class {
    uri: string
    exists = true
    delete = disk.remove
    constructor(folder: string, name: string) {
      this.uri = `${folder}/${name}`
    }
    create() {}
    write() {
      return new Promise<void>((resolve, reject) => {
        disk.finishWrite = resolve
        disk.failWrite = reject
      })
    }
  },
}))
vi.mock("expo-sharing", () => ({
  isAvailableAsync: async () => true,
  shareAsync: vi.fn(async () => {}),
}))
vi.mock("@/core/auth/client", () => ({}))

beforeEach(() => {
  vi.clearAllMocks()
})

const settle = () => new Promise((resolve) => setTimeout(resolve))

it("shares a PDF only once it is fully written, then deletes it", async () => {
  const sharing = sharePdfBytes("Receipt 1", new ArrayBuffer(4))
  await settle()
  expect(shareAsync).not.toHaveBeenCalled()
  expect(disk.remove).not.toHaveBeenCalled()
  disk.finishWrite()
  await sharing
  expect(shareAsync).toHaveBeenCalledWith(
    "cache/Receipt-1.pdf",
    expect.anything()
  )
  expect(disk.remove).toHaveBeenCalledOnce()
})

it("reports a failed write instead of sharing", async () => {
  const sharing = sharePdfBytes("Receipt 1", new ArrayBuffer(4))
  await settle()
  disk.failWrite(new Error("Disk full"))
  await expect(sharing).rejects.toThrow("Disk full")
  expect(shareAsync).not.toHaveBeenCalled()
  expect(disk.remove).toHaveBeenCalledOnce()
})
