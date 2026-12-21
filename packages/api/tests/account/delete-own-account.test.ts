import { beforeEach, describe, expect, it, vi } from "vitest"

const authRepo = vi.hoisted(() => ({
  deleteUser: vi.fn(),
  findUserForUpdate: vi.fn(),
}))
const fileRepo = vi.hoisted(() => ({ listFilesForOrganization: vi.fn() }))
const organizationRepo = vi.hoisted(() => ({
  countOrganizationMembers: vi.fn(),
  deleteOrganization: vi.fn(),
  findSoleOwnerOrganizationsForUser: vi.fn(),
}))
const platformRepo = vi.hoisted(() => ({
  appendPlatformAudit: vi.fn(),
  countSuperAdmins: vi.fn(),
  findPlatformAccessForUser: vi.fn(),
}))

vi.mock("@workspace/db/auth", () => authRepo)
vi.mock("@workspace/db/files", () => fileRepo)
vi.mock("@workspace/db/organizations", () => organizationRepo)
vi.mock("@workspace/db/platform", () => platformRepo)
vi.mock("@workspace/db", () => ({
  db: {
    transaction: async <T>(callback: (tx: unknown) => Promise<T>) =>
      callback({}),
  },
}))

import { deleteOwnAccountUseCase } from "../../src/account/delete-own-account"

const ctx = { userId: "user-1" }
const solo = { organizationId: "org-solo", organizationName: "Solo Builders" }
const shared = { organizationId: "org-team", organizationName: "Team Builders" }

describe("deleting your own account", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    authRepo.findUserForUpdate.mockResolvedValue([{ id: "user-1" }])
    platformRepo.findPlatformAccessForUser.mockResolvedValue([])
    organizationRepo.findSoleOwnerOrganizationsForUser.mockResolvedValue([])
    fileRepo.listFilesForOrganization.mockResolvedValue([])
  })

  it("deletes a member's account and leaves their workspaces alone", async () => {
    await expect(deleteOwnAccountUseCase(ctx)).resolves.toEqual({
      fileKeys: [],
    })
    expect(organizationRepo.deleteOrganization).not.toHaveBeenCalled()
    expect(authRepo.deleteUser).toHaveBeenCalledWith({}, "user-1")
  })

  it("erases a workspace the person runs alone and returns its file keys", async () => {
    organizationRepo.findSoleOwnerOrganizationsForUser.mockResolvedValue([solo])
    organizationRepo.countOrganizationMembers.mockResolvedValue(1)
    fileRepo.listFilesForOrganization.mockResolvedValue([
      { key: "receipt-a" },
      { key: "receipt-b" },
    ])

    await expect(deleteOwnAccountUseCase(ctx)).resolves.toEqual({
      fileKeys: ["receipt-a", "receipt-b"],
    })
    expect(organizationRepo.deleteOrganization).toHaveBeenCalledWith(
      {},
      "org-solo"
    )
    expect(platformRepo.appendPlatformAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        operation: "user_account_self_deleted",
        metadata: {
          deletedUserId: "user-1",
          deletedWorkspaces: ["Solo Builders"],
        },
      })
    )
    expect(authRepo.deleteUser).toHaveBeenCalled()
  })

  it("refuses while a workspace they solely own still has colleagues", async () => {
    organizationRepo.findSoleOwnerOrganizationsForUser.mockResolvedValue([
      solo,
      shared,
    ])
    organizationRepo.countOrganizationMembers.mockImplementation(
      async (_tx: unknown, id: string) => (id === "org-team" ? 3 : 1)
    )

    await expect(deleteOwnAccountUseCase(ctx)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("Team Builders has other members"),
    })
    expect(organizationRepo.deleteOrganization).not.toHaveBeenCalled()
    expect(authRepo.deleteUser).not.toHaveBeenCalled()
  })

  it("refuses for the last super admin", async () => {
    platformRepo.findPlatformAccessForUser.mockResolvedValue([
      { role: "super_admin" },
    ])
    platformRepo.countSuperAdmins.mockResolvedValue([{ value: 1 }])

    await expect(deleteOwnAccountUseCase(ctx)).rejects.toMatchObject({
      code: "CONFLICT",
    })
    expect(authRepo.deleteUser).not.toHaveBeenCalled()
  })
})
