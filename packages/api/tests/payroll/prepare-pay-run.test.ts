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

import { changePayrollUseCase } from "../../src/payroll/payroll"

const ctx = {
  userId: "user-1",
  organizationId: "org-1",
  role: "accountant" as const,
}
const prepare = {
  action: "prepare",
  projectId: "p1",
  lineId: "a1",
  weekStart: "2026-12-09",
}
const mason = { id: "w1", payBasis: "day", rateCents: 4_500_000 }
const clerk = { id: "w2", payBasis: "month", rateCents: 90_000_000 }

describe("preparing a pay run for a past week", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    payroll.findPayRunForPeriod.mockResolvedValue([])
    payroll.insertPayRun.mockResolvedValue([{ id: "run-1" }])
    payroll.linesForPayRun.mockResolvedValue([])
    payroll.listActiveWorkersForProject.mockResolvedValue([mason, clerk])
    payroll.listAttendanceBetween.mockResolvedValue([
      { workerId: "w1", halfDays: 2 },
      { workerId: "w1", halfDays: 2 },
      { workerId: "w1", halfDays: 1 },
      { workerId: "w2", halfDays: 2 },
    ])
    payroll.listPaidHalfDays.mockResolvedValue([])
  })

  it("opens the run on that week's Monday with every day logged", async () => {
    await expect(changePayrollUseCase(ctx, prepare)).resolves.toEqual({
      id: "run-1",
    })
    expect(payroll.insertPayRun.mock.calls[0]?.[1]).toMatchObject({
      periodStart: "2026-12-07",
      periodEnd: "2026-12-13",
    })
    expect(payroll.replacePayRunLines.mock.calls[0]?.[3]).toMatchObject([
      { workerId: "w1", halfDays: 5, grossCents: 11_250_000 },
      { workerId: "w2", halfDays: 2, grossCents: 20_769_231 },
    ])
  })

  it("leaves out what another project's run already paid that week", async () => {
    payroll.listPaidHalfDays.mockResolvedValue([
      { workerId: "w1", halfDays: 4 },
      { workerId: "w2", halfDays: 2 },
    ])
    await changePayrollUseCase(ctx, prepare)
    expect(payroll.replacePayRunLines.mock.calls[0]?.[3]).toMatchObject([
      { workerId: "w1", halfDays: 1, grossCents: 2_250_000 },
    ])
    expect(payroll.replacePayRunLines.mock.calls[0]?.[3]).toHaveLength(1)
  })
})
