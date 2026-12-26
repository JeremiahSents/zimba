import { beforeEach, describe, expect, it, vi } from "vitest"

const payroll = vi.hoisted(() => ({
  findPayRunByExpense: vi.fn(),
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
  findReceiptIdByIdempotencyKey: vi.fn(),
  insertReceipt: vi.fn(),
  insertReceiptLine: vi.fn(),
  insertReceiptPayment: vi.fn(),
}))
vi.mock("../../src/team/read-team", () => ({ listTeamUseCase: vi.fn() }))

import { findAllocationForProject } from "@workspace/db/projects"
import {
  findReceiptIdByIdempotencyKey,
  insertReceipt,
  insertReceiptLine,
  insertReceiptPayment,
} from "@workspace/db/receipts"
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

describe("paying a salary without logged days", () => {
  const paySalary = {
    action: "paySalary",
    workerId: "w2",
    lineId: "a1",
    month: "2026-12-09",
    amount: 450_000,
    method: "bank",
    paymentDate: "2026-12-24",
    idempotencyKey: "0d5c6c3e-6a57-4d3e-9a55-0d3a6f0f7c11",
  }
  beforeEach(() => {
    vi.clearAllMocks()
    payroll.findWorker.mockResolvedValue([clerk])
    payroll.findPayRunForPeriod.mockResolvedValue([])
    payroll.insertPayRun.mockResolvedValue([{ id: "salary-1" }])
    vi.mocked(findReceiptIdByIdempotencyKey).mockResolvedValue(undefined)
    vi.mocked(insertReceipt).mockResolvedValue({ id: "e1" } as never)
  })

  it("records a paid run and expense for the amount given", async () => {
    await expect(changePayrollUseCase(ctx, paySalary)).resolves.toEqual({
      id: "salary-1",
    })
    expect(payroll.insertPayRun.mock.calls[0]?.[1]).toMatchObject({
      projectId: "p1",
      salaryWorkerId: "w2",
      periodType: "monthly",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
    })
    expect(payroll.replacePayRunLines.mock.calls).toEqual([
      [
        {},
        "org-1",
        "salary-1",
        [expect.objectContaining({ halfDays: 0, grossCents: 45_000_000 })],
      ],
    ])
    expect(vi.mocked(insertReceiptLine).mock.calls[0]?.[1]).toMatchObject({
      itemDescription: "Salary · Clerk · Dec 2026",
      budgetItemId: "a1",
      amountCents: 45_000_000,
    })
    expect(vi.mocked(insertReceiptPayment).mock.calls[0]?.[1]).toMatchObject({
      amountCents: 45_000_000,
    })
    expect(payroll.updatePayRun.mock.calls[0]?.slice(2)).toEqual([
      "salary-1",
      expect.objectContaining({ status: "paid", expenseId: "e1" }),
    ])
  })

  it("takes the worker's days off a draft for the same month", async () => {
    payroll.findPayRunForPeriod.mockResolvedValue([{ id: "draft" }])
    payroll.lockPayRun.mockResolvedValue([{ id: "draft", status: "draft" }])
    payroll.linesForPayRun.mockResolvedValue([
      { id: "x", workerId: "w2", halfDays: 2 },
      { id: "y", workerId: "w3", halfDays: 4 },
    ])
    await changePayrollUseCase(ctx, paySalary)
    expect(payroll.replacePayRunLines.mock.calls[0]?.slice(2)).toEqual([
      "draft",
      [{ workerId: "w3", halfDays: 4 }],
    ])
  })

  it("pays once when the same request arrives twice", async () => {
    vi.mocked(findReceiptIdByIdempotencyKey).mockResolvedValue("e1")
    payroll.findPayRunByExpense.mockResolvedValue([{ id: "salary-1" }])
    await expect(changePayrollUseCase(ctx, paySalary)).resolves.toEqual({
      id: "salary-1",
    })
    expect(payroll.insertPayRun).not.toHaveBeenCalled()
  })

  it("refuses day workers, nothing to pay and people who can't pay", async () => {
    await expect(
      changePayrollUseCase({ ...ctx, role: "site_manager" }, paySalary)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(
      changePayrollUseCase(ctx, { ...paySalary, amount: 0 })
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    payroll.findWorker.mockResolvedValue([mason])
    await expect(changePayrollUseCase(ctx, paySalary)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    })
    expect(insertReceipt).not.toHaveBeenCalled()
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
