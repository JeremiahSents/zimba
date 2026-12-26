import { beforeEach, describe, expect, it, vi } from "vitest"
import type { MobilePayroll } from "../../src/payroll/schemas"
import { readProjectReportUseCase } from "../../src/reports/project-report"
import type { ResolvedWorkspaceContext } from "../../src/shared/organization-types"

const mocks = vi.hoisted(() => ({ workspace: vi.fn(), payroll: vi.fn() }))
vi.mock("@workspace/db", () => ({ db: {} }))
vi.mock("@workspace/db/projects", () => ({}))
vi.mock("../../src/mobile/read-workspace", () => ({
  readMobileWorkspaceUseCase: mocks.workspace,
}))
vi.mock("../../src/payroll/payroll", () => ({
  readPayrollUseCase: mocks.payroll,
}))

const projectId = "7d9f0e52-6a3b-4f0c-9b1e-0d1a2b3c4d5e"
const ctx = { organizationId: "org" } as ResolvedWorkspaceContext
const worker = (id: string, over = {}) => ({
  id,
  projectId,
  budgetItemId: null,
  name: id,
  trade: "Mason",
  phone: null,
  payBasis: "day" as const,
  rate: 40_000,
  startDate: "2026-01-01",
  archived: false,
  ...over,
})
const paidRun = (periodStart: string, periodEnd: string, paidAt: string) => ({
  id: periodStart,
  projectId,
  lineId: "labour",
  salaryWorkerId: null,
  periodType: "weekly" as const,
  periodStart,
  periodEnd,
  status: "paid" as const,
  expenseId: `wages-${periodStart}`,
  method: "cash",
  reference: null,
  paidAt,
  paidBy: "Amina",
  lines: [
    {
      workerId: "Ann",
      halfDays: 4,
      payBasis: "day" as const,
      rate: 40_000,
      gross: 80_000,
      advance: 5_000,
    },
  ],
})
const expense = (id: string, date: string, amount: number, over = {}) => ({
  id,
  projectId,
  supplierId: null,
  supplier: "",
  date,
  amount,
  paid: amount,
  items: [{ description: id }],
  payments: [{ date, method: "cash", amount }],
  ...over,
})
const payroll: MobilePayroll = {
  canPay: true,
  since: "2026-11-30",
  workers: [
    worker("Ann"),
    worker("Clerk", { payBasis: "month", rate: 520_000 }),
    worker("Other site", { projectId: "elsewhere" }),
  ],
  attendance: [
    { workerId: "Ann", date: "2026-12-22", halfDays: 2 },
    { workerId: "Clerk", date: "2026-12-22", halfDays: 2 },
    { workerId: "Other site", date: "2026-12-22", halfDays: 2 },
  ],
  payRuns: [paidRun("2026-12-14", "2026-12-20", "2026-12-20T00:00:00.000Z")],
}
const read = (over = {}) =>
  readProjectReportUseCase(ctx, {
    projectId,
    from: "2026-12-01",
    to: "2026-12-26",
    sections: ["payroll"],
    ...over,
  })

describe("project report payroll", () => {
  beforeEach(() => {
    mocks.payroll.mockResolvedValue(payroll)
    mocks.workspace.mockResolvedValue({
      name: "Site",
      projects: [
        {
          id: projectId,
          name: "Office",
          location: "Town",
          currency: "UGX",
          budget: 1_000_000,
          lines: [
            { id: "labour", name: "Labour", budget: 500_000, spent: 75_000 },
          ],
        },
      ],
      expenses: [
        expense("cement", "2026-12-10", 200_000),
        expense("wages-2026-12-14", "2026-12-20", 75_000),
      ],
    })
  })

  it("keeps paid wages inside spending and unpaid wages apart", async () => {
    const report = await read()
    expect(report.spentCents).toBe(27_500_000)
    expect(report.payroll).toMatchObject({
      paidInSpendCents: 7_500_000,
      paidOutsideCents: 0,
      // Ann's 40,000 day and one 20,000 day of the clerk's month.
      unpaidCents: 6_000_000,
      spentWithUnpaidCents: 33_500_000,
      totals: { days: 4, netCents: 13_500_000, advanceCents: 500_000 },
    })
    expect(
      report.payroll?.runs.map((r) => [
        r.periodType,
        r.periodLabel,
        r.budgetLineName,
        r.status,
        r.netCents,
      ])
    ).toEqual([
      [
        "monthly",
        "Dec 2026 · 1 Dec – 31 Dec 2026",
        "Labour",
        "draft",
        2_000_000,
      ],
      [
        "weekly",
        "Week 52 · 21 Dec – 27 Dec 2026",
        "Labour",
        "draft",
        4_000_000,
      ],
      ["weekly", "Week 51 · 14 Dec – 20 Dec 2026", "Labour", "paid", 7_500_000],
    ])
  })

  it("adds up each worker across their runs", async () => {
    const { payroll: section } = await read()
    expect(section?.workers).toMatchObject([
      { name: "Ann", days: 3, grossCents: 12_000_000, netCents: 11_500_000 },
      { name: "Clerk", days: 1, netCents: 2_000_000 },
    ])
  })

  it("shows wages paid outside the period without calling them spending", async () => {
    const report = await read({ from: "2026-12-16", to: "2026-12-19" })
    expect(report.payroll).toMatchObject({
      paidInSpendCents: 0,
      paidOutsideCents: 7_500_000,
    })
    expect(report.spentCents).toBe(0)
  })

  it("includes a run paid in the period for days before it", async () => {
    const report = await read({ from: "2026-12-20", to: "2026-12-20" })
    expect(report.payroll?.paidInSpendCents).toBe(7_500_000)
  })

  it("makes a payslip per worker and run only when asked", async () => {
    expect((await read()).payslips).toBeUndefined()
    const { payslips, payroll: section } = await read({
      sections: ["payslips"],
    })
    expect(section).toBeUndefined()
    expect(payslips?.map((p) => [p.name, p.status, p.netCents])).toEqual([
      ["Clerk", "draft", 2_000_000],
      ["Ann", "draft", 4_000_000],
      ["Ann", "paid", 7_500_000],
    ])
  })

  it("reads everything recorded when the period has no start", async () => {
    const report = await read({ from: null })
    expect(report.periodLabel).toBe("All time to 26 Dec 2026")
    expect(mocks.payroll).toHaveBeenLastCalledWith(ctx, "2000-01-01")
  })

  it("leaves payroll unread when no wages are asked for", async () => {
    mocks.payroll.mockClear()
    expect((await read({ sections: ["lines"] })).payroll).toBeUndefined()
    expect(mocks.payroll).not.toHaveBeenCalled()
  })
})
