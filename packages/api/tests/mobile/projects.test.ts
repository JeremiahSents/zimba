import { expect, it, vi } from "vitest"
import { changeMobileProjectUseCase } from "../../src/mobile/projects"

const create = vi.hoisted(() => vi.fn(async () => ({ id: "project" })))
vi.mock("../../src/projects/create-project", () => ({
  createProjectWithAllocationsUseCase: create,
}))
vi.mock("../../src/projects/manage-project", () => ({
  updateProjectUseCase: vi.fn(),
}))
vi.mock("../../src/projects/manage-allocation", () => ({
  createAllocationUseCase: vi.fn(async () => ({ id: "line" })),
}))
const ctx = {
  organizationId: "org",
  role: "owner" as const,
  userId: "user",
  organizationName: "Org",
  slug: "site",
}
const input = {
  action: "create",
  organizationId: "other",
  details: {
    name: "School",
    buildingType: "Institutional",
    location: "Gayaza",
    landSize: "2 acres",
    clientName: null,
    startDate: null,
    targetEndDate: null,
  },
  allocations: [{ name: "Roof", budget: 1500 }],
}
it("rejects read-only roles and invalid budgets before writing", async () => {
  await expect(
    changeMobileProjectUseCase({ ...ctx, role: "viewer" }, input)
  ).rejects.toMatchObject({ code: "FORBIDDEN" })
  await expect(
    changeMobileProjectUseCase(ctx, { ...input, allocations: [] })
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  await expect(
    changeMobileProjectUseCase(ctx, {
      ...input,
      details: {
        ...input.details,
        startDate: "2027-05-20",
        targetEndDate: "2027-01-10",
      },
    })
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  expect(create).not.toHaveBeenCalled()
})
it("uses the resolved workspace for the project and its lines", async () => {
  expect(await changeMobileProjectUseCase(ctx, input)).toEqual({
    projectId: "project",
  })
  expect(create).toHaveBeenCalledWith(ctx, {
    ...input.details,
    organizationId: "org",
    currency: "UGX",
    allocations: input.allocations,
  })
})
it("returns the new budget line so a form can select it", async () => {
  expect(
    await changeMobileProjectUseCase(ctx, {
      action: "addLine",
      projectId: "project",
      line: { name: "Labour", budget: 2_000_000 },
    })
  ).toEqual({ projectId: "project", lineId: "line" })
})
