import { beforeEach, describe, expect, it, vi } from "vitest"

const payroll = vi.hoisted(() => ({
  findPayRunForPeriod: vi.fn(),
  findWorker: vi.fn(),
  insertPayRun: vi.fn(),
  insertWorker: vi.fn(),
  linesForPayRun: vi.fn(),
  listActiveWorkersForProject: vi.fn(),
  listAttendanceBetween: vi.fn(),
  listAttendanceSince: vi.fn(),
  listPaidHalfDays: vi.fn(),
  listPayRunLines: vi.fn(),
  listPayRuns: vi.fn(),
  listWorkers: vi.fn(),
  lockPayRun: vi.fn(),
  replacePayRunLines: vi.fn(),
  updatePayRun: vi.fn(),
  updateWorker: vi.fn(),
  upsertAttendance: vi.fn(),
}))

vi.mock("@workspace/db", () => ({
  db: { transaction: (run: (tx: unknown) => unknown) => run({}) },
}))
vi.mock("@workspace/db/audit", () => ({ appendAuditEvent: vi.fn() }))
vi.mock("@workspace/db/payroll", () => payroll)
vi.mock("@workspace/db/projects", () => ({
  findActiveProjectForOrganization: vi.fn().mockResolvedValue([{ id: "p1" }]),
  findAllocationForProject: vi.fn().mockResolvedValue([{ id: "a1" }]),
}))
vi.mock("@workspace/db/receipts", () => ({
  insertReceipt: vi.fn(),
  insertReceiptLine: vi.fn(),
  insertReceiptPayment: vi.fn(),
}))
vi.mock("../../src/team/read-team", () => ({ listTeamUseCase: vi.fn() }))

import { findAllocationForProject } from "@workspace/db/projects"
import { changePayrollUseCase } from "../../src/payroll/payroll"

const ctx = {
  userId: "user-1",
  organizationId: "org-1",
  organizationName: "Zimba",
  slug: "zimba",
  role: "accountant" as const,
}
const prepare = {
  action: "prepare",
  projectId: "p1",
  lineId: "a1",
  periodType: "weekly",
  periodStart: "2026-12-09",
}
const mason = {
  id: "w1",
  name: "Mason",
  projectId: "p1",
  payBasis: "day",
  rateCents: 4_500_000,
}
const clerk = {
  id: "w2",
  name: "Clerk",
  projectId: "p1",
  payBasis: "month",
  rateCents: 50_000_000,
}
const paidWeek = {
  projectId: "p2",
  periodType: "weekly",
  periodStart: "2026-12-07",
  periodEnd: "2026-12-13",
}

describe("preparing a pay run", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    payroll.findPayRunForPeriod.mockResolvedValue([])
    payroll.insertPayRun.mockResolvedValue([{ id: "run-1" }])
    payroll.linesForPayRun.mockResolvedValue([])
    payroll.listActiveWorkersForProject.mockResolvedValue([mason, clerk])
    payroll.listAttendanceBetween.mockResolvedValue([
      { workerId: "w1", date: "2026-12-07", halfDays: 2 },
      { workerId: "w1", date: "2026-12-08", halfDays: 2 },
      { workerId: "w1", date: "2026-12-09", halfDays: 1 },
      { workerId: "w2", date: "2026-12-08", halfDays: 2 },
    ])
    payroll.listPaidHalfDays.mockResolvedValue([])
  })
  const rows = () => payroll.replacePayRunLines.mock.calls[0]?.[3]

  it("opens a weekly run on Monday for day, week and task workers", async () => {
    await expect(changePayrollUseCase(ctx, prepare)).resolves.toEqual({
      id: "run-1",
    })
    expect(payroll.insertPayRun.mock.calls[0]?.[1]).toMatchObject({
      periodType: "weekly",
      periodStart: "2026-12-07",
      periodEnd: "2026-12-13",
    })
    expect(rows()).toEqual([
      expect.objectContaining({
        workerId: "w1",
        halfDays: 5,
        grossCents: 11_250_000,
      }),
    ])
  })

  it("opens a monthly run on the 1st for monthly workers", async () => {
    await changePayrollUseCase(ctx, { ...prepare, periodType: "monthly" })
    expect(payroll.insertPayRun.mock.calls[0]?.[1]).toMatchObject({
      periodType: "monthly",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
    })
    expect(rows()).toEqual([
      expect.objectContaining({
        workerId: "w2",
        halfDays: 2,
        grossCents: 1_923_077,
      }),
    ])
  })

  it("leaves out what another project's run already paid that week", async () => {
    payroll.listPaidHalfDays.mockResolvedValue([
      { ...paidWeek, workerId: "w1", halfDays: 4 },
    ])
    await changePayrollUseCase(ctx, prepare)
    expect(rows()).toEqual([
      expect.objectContaining({
        workerId: "w1",
        halfDays: 1,
        grossCents: 2_250_000,
      }),
    ])
  })

  it("keeps an advance when a draft is rebuilt", async () => {
    payroll.findPayRunForPeriod.mockResolvedValue([
      { id: "run-1", status: "draft" },
    ])
    payroll.linesForPayRun.mockResolvedValue([
      { workerId: "w1", advanceCents: 1_000_000 },
    ])
    await changePayrollUseCase(ctx, prepare)
    expect(payroll.insertPayRun).not.toHaveBeenCalled()
    expect(rows()).toEqual([
      expect.objectContaining({ workerId: "w1", advanceCents: 1_000_000 }),
    ])
  })
})

describe("logging days around a paid run", () => {
  const log = (workerId: string, date: string) =>
    changePayrollUseCase(ctx, {
      action: "attendance",
      date,
      entries: [{ workerId, halfDays: 2 }],
    })
  beforeEach(() => {
    vi.clearAllMocks()
    payroll.listWorkers.mockResolvedValue([mason, clerk])
    payroll.listPaidHalfDays.mockResolvedValue([
      { ...paidWeek, projectId: "p1", workerId: "w1", halfDays: 4 },
    ])
  })

  it("locks weekly workers but not monthly ones in a paid week", async () => {
    await expect(log("w1", "2026-12-10")).rejects.toMatchObject({
      code: "CONFLICT",
    })
    expect(payroll.upsertAttendance).not.toHaveBeenCalled()
    await expect(log("w2", "2026-12-10")).resolves.toEqual({ id: "2026-12-10" })
  })
})

it("refuses a budget line from another project on a worker", async () => {
  vi.mocked(findAllocationForProject).mockResolvedValueOnce([])
  await expect(
    changePayrollUseCase(ctx, {
      action: "worker",
      details: {
        projectId: "p1",
        budgetItemId: "other",
        name: "Kato",
        trade: "Mason",
        phone: null,
        payBasis: "day",
        rate: 50_000,
        startDate: "2026-12-01",
      },
    })
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  expect(payroll.insertWorker).not.toHaveBeenCalled()
})
