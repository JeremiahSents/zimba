import { describe, expect, it } from "vitest"
import {
  addDays,
  earnedCents,
  isDayPaid,
  labourLine,
  monthStartOf,
  type PaidLine,
  payPeriodOf,
  periodLabel,
  periodName,
  rateLabel,
  salariedWorkers,
  salaryMonths,
  salaryOf,
  unpaidHalfDays,
  wageLine,
  wagePeriods,
  weekNumber,
  weekStartOf,
  whoText,
} from "../../src/payroll/periods"
import type {
  MobilePayroll,
  PayrollRun,
  PayrollWorker,
} from "../../src/payroll/schemas"

describe("pay periods", () => {
  it("runs weeks from Monday to Sunday", () => {
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14")
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28")
    expect(payPeriodOf("weekly", "2026-12-30")).toEqual({
      periodType: "weekly",
      periodStart: "2026-12-28",
      periodEnd: "2027-01-03",
    })
  })
  it("runs months from the 1st to their last day", () => {
    expect(payPeriodOf("monthly", "2026-12-24")).toMatchObject({
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
    })
    expect(payPeriodOf("monthly", "2028-02-10").periodEnd).toBe("2028-02-29")
    expect(monthStartOf("2026-02-15", -3)).toBe("2025-11-01")
  })
  it("names weeks and months apart", () => {
    expect(weekNumber("2026-12-14")).toBe(51)
    expect(weekNumber("2025-12-29")).toBe(1)
    expect(weekNumber("2026-12-28")).toBe(53)
    expect(periodName(payPeriodOf("weekly", "2026-12-14"))).toBe("Week 51")
    expect(periodName(payPeriodOf("monthly", "2026-12-14"))).toBe("Dec 2026")
    expect(periodLabel(payPeriodOf("weekly", "2026-12-14"))).toBe(
      "Week 51 · 14 Dec – 20 Dec 2026"
    )
  })
  it("adds days across month ends", () => {
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03")
  })
})

describe("earnedCents", () => {
  it("multiplies day and task rates by the units logged", () => {
    expect(earnedCents("day", 6_000_000, 12)).toBe(36_000_000)
    expect(earnedCents("day", 2_500_000, 11)).toBe(13_750_000)
    expect(earnedCents("task", 1_000_000, 3)).toBe(1_500_000)
  })
  it("spreads a week's rate over six working days", () => {
    expect(earnedCents("week", 30_000_000, 2)).toBe(5_000_000)
    expect(earnedCents("week", 30_000_000, 12)).toBe(30_000_000)
  })
  it("spreads a month's rate over 26 working days", () => {
    // 500,000 a month: one day is 19,231 and a full month is exactly 500,000.
    expect(Math.round(earnedCents("month", 50_000_000, 2) / 100)).toBe(19_231)
    expect(earnedCents("month", 50_000_000, 52)).toBe(50_000_000)
  })
  it("shows weekly and monthly rates as a day's pay too", () => {
    expect(rateLabel({ payBasis: "month", rate: 500_000 })).toBe(
      "500,000/mo · ~19,231/day"
    )
    expect(rateLabel({ payBasis: "day", rate: 45_000 })).toBe("45,000/day")
  })
  it("pays nothing when no days are logged", () => {
    expect(earnedCents("month", 90_000_000, 0)).toBe(0)
    expect(earnedCents("day", 6_000_000, 0)).toBe(0)
  })
})

const paidLine = (
  periodType: "weekly" | "monthly",
  date: string,
  over: Partial<PaidLine> = {}
): PaidLine => ({
  ...payPeriodOf(periodType, date),
  projectId: "p1",
  workerId: "w1",
  salary: false,
  halfDays: 2,
  ...over,
})

describe("isDayPaid", () => {
  const mason = { id: "w1", projectId: "p1", payBasis: "day" as const }
  const clerk = { id: "w2", projectId: "p1", payBasis: "month" as const }

  it("locks only workers paid by that kind of period", () => {
    const paid = [paidLine("weekly", "2026-12-14")]
    expect(isDayPaid(mason, "2026-12-20", paid)).toBe(true)
    expect(isDayPaid(mason, "2026-12-21", paid)).toBe(false)
    expect(isDayPaid(clerk, "2026-12-16", paid)).toBe(false)
    const month = [paidLine("monthly", "2026-12-01", { workerId: "w2" })]
    expect(isDayPaid(clerk, "2026-12-31", month)).toBe(true)
    expect(isDayPaid(mason, "2026-12-31", month)).toBe(false)
  })
  it("leaves a worker who changed project free to log days there", () => {
    const moved = { ...mason, projectId: "p2" }
    expect(
      isDayPaid(moved, "2026-12-16", [paidLine("weekly", "2026-12-14")])
    ).toBe(false)
  })
  it("keeps days locked after a worker moves from weekly to monthly pay", () => {
    const now = { ...mason, payBasis: "month" as const }
    const paid = [paidLine("weekly", "2026-12-14")]
    expect(isDayPaid(now, "2026-12-16", paid)).toBe(true)
    expect(isDayPaid(now, "2026-12-22", paid)).toBe(false)
  })
})

describe("unpaidHalfDays", () => {
  const week = payPeriodOf("weekly", "2026-12-14")
  const days = [
    { date: "2026-12-13", halfDays: 2 },
    { date: "2026-12-14", halfDays: 2 },
    { date: "2026-12-16", halfDays: 1 },
  ]
  it("counts only days inside the period", () => {
    expect(unpaidHalfDays("w1", days, week, [])).toBe(3)
  })
  it("takes off what another project already paid for the period", () => {
    const paid = [paidLine("weekly", "2026-12-14")]
    expect(unpaidHalfDays("w1", days, week, paid)).toBe(1)
    expect(unpaidHalfDays("w2", days, week, paid)).toBe(3)
  })
  it("never pays a week twice when the worker moves to monthly pay", () => {
    const month = payPeriodOf("monthly", "2026-12-14")
    const paid = [paidLine("weekly", "2026-12-14", { halfDays: 3 })]
    expect(unpaidHalfDays("w1", days, month, paid)).toBe(2)
  })
})

describe("a salary paid without logged days", () => {
  const clerk = { id: "w1", projectId: "p1", payBasis: "month" as const }
  const paid = [
    paidLine("monthly", "2026-12-01", { salary: true, halfDays: 0 }),
  ]
  const month = payPeriodOf("monthly", "2026-12-14")
  const days = [{ date: "2026-12-14", halfDays: 2 }]

  it("settles that worker's month and nobody else's", () => {
    expect(unpaidHalfDays("w1", days, month, paid)).toBe(0)
    expect(unpaidHalfDays("w2", days, month, paid)).toBe(2)
    expect(isDayPaid(clerk, "2026-12-31", paid)).toBe(true)
    expect(isDayPaid(clerk, "2027-01-01", paid)).toBe(false)
    expect(isDayPaid({ ...clerk, id: "w2" }, "2026-12-31", paid)).toBe(false)
  })
})

const worker = (id: string, over: Partial<PayrollWorker> = {}) => ({
  id,
  projectId: "p1",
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
const payroll = (over: Partial<MobilePayroll>): MobilePayroll => ({
  canPay: true,
  since: "2026-08-31",
  workers: [],
  attendance: [],
  payRuns: [],
  ...over,
})

describe("wagePeriods", () => {
  const today = "2026-12-24"
  const projects = [{ id: "p1", status: "active" }]
  const clerk = worker("clerk", { payBasis: "month", rate: 500_000 })

  it("puts weekly and monthly staff on separate runs", () => {
    const rows = wagePeriods(
      payroll({
        workers: [worker("mason"), clerk],
        attendance: [
          { workerId: "mason", date: "2026-12-22", halfDays: 1 },
          { workerId: "clerk", date: "2026-12-22", halfDays: 2 },
          { workerId: "clerk", date: "2026-11-09", halfDays: 2 },
        ],
      }),
      projects,
      today
    )
    expect(
      rows.map((r) => [periodName(r), r.status, Math.round(r.amount)])
    ).toEqual([
      ["Dec 2026", "due", 19_231],
      ["Week 52", "due", 20_000],
      ["Nov 2026", "missed", 19_231],
    ])
  })
  it("lists a salary beside the days the rest of the crew is owed", () => {
    const salary: PayrollRun = {
      ...payPeriodOf("monthly", "2026-12-01"),
      id: "salary",
      projectId: "p1",
      lineId: "l1",
      salaryWorkerId: "clerk",
      status: "paid",
      expenseId: "e1",
      method: "cash",
      reference: null,
      paidAt: "2026-12-24T00:00:00.000Z",
      paidBy: null,
      lines: [
        {
          workerId: "clerk",
          halfDays: 0,
          payBasis: "month",
          rate: 500_000,
          gross: 300_000,
          advance: 0,
        },
      ],
    }
    const crew = payroll({
      workers: [clerk, { ...clerk, id: "guard", name: "Guard" }],
      attendance: [
        { workerId: "clerk", date: "2026-12-22", halfDays: 2 },
        { workerId: "guard", date: "2026-12-22", halfDays: 2 },
      ],
      payRuns: [salary],
    })
    const rows = wagePeriods(crew, projects, today)
    expect(
      rows.map((r) => [
        r.status,
        Math.round(r.amount),
        whoText(r, crew.workers),
      ])
    ).toEqual([
      ["paid", 300_000, "clerk · Salary"],
      ["due", 19_231, "1 worker"],
    ])
    expect(salaryOf(crew, clerk, "2026-12-09")).toEqual({
      paid: 300_000,
      left: 200_000,
    })
    expect(salaryOf(crew, clerk, "2026-11-09").left).toBe(500_000)
  })
  it("offers months back to the worker's first", () => {
    const months = (startDate: string) =>
      salaryMonths({ startDate }, today).map(periodName)
    expect(months("2026-11-20")).toEqual(["Dec 2026", "Nov 2026"])
    expect(months("2027-01-05")).toEqual(["Dec 2026"])
    expect(months("2020-01-01")).toHaveLength(12)
  })
  it("offers only monthly staff on active projects", () => {
    const crew = payroll({
      workers: [worker("mason"), clerk, { ...clerk, id: "x", projectId: "p9" }],
    })
    expect(salariedWorkers(crew, projects)).toEqual([clerk])
  })
  it("skips a month whose first days were not loaded", () => {
    expect(
      wagePeriods(
        payroll({
          workers: [clerk],
          attendance: [{ workerId: "clerk", date: "2026-08-31", halfDays: 2 }],
        }),
        projects,
        today
      )
    ).toEqual([])
  })
})

describe("weekly wage periods", () => {
  const week = "2026-12-21"
  const projects = [
    { id: "ntinda", status: "active" },
    { id: "kira", status: "active" },
    { id: "done", status: "completed" },
  ]
  const at = (id: string, projectId: string, over = {}) =>
    worker(id, { projectId, ...over })
  const run = (
    projectId: string,
    periodStart: string,
    over = {}
  ): PayrollRun => ({
    id: `${projectId}-${periodStart}`,
    projectId,
    lineId: "labour",
    ...payPeriodOf("weekly", periodStart),
    status: "paid",
    expenseId: "e",
    method: "cash",
    reference: null,
    paidAt: null,
    paidBy: null,
    lines: [],
    ...over,
  })
  const line = (workerId: string, halfDays: number, advance = 0) => ({
    workerId,
    halfDays,
    payBasis: "day" as const,
    rate: 40_000,
    gross: halfDays * 20_000,
    advance,
  })
  const crew = (over: Partial<MobilePayroll>) =>
    payroll({ workers: [at("ann", "ntinda"), at("ben", "kira")], ...over })
  const summary = (p: MobilePayroll) =>
    wagePeriods(p, projects, week).map((w) => [
      w.projectId,
      w.periodStart,
      w.status,
      w.amount,
      w.workers,
    ])

  it("splits logged weeks into due, missed and paid", () => {
    expect(
      summary(
        crew({
          attendance: [
            { workerId: "ann", date: "2026-12-21", halfDays: 2 },
            { workerId: "ben", date: "2026-12-20", halfDays: 1 },
            { workerId: "ann", date: "2026-12-14", halfDays: 2 },
            { workerId: "ann", date: "2026-12-08", halfDays: 0 },
          ],
          payRuns: [run("ntinda", "2026-12-14", { lines: [line("ann", 2)] })],
        })
      )
    ).toEqual([
      ["ntinda", "2026-12-21", "due", 40_000, 1],
      ["ntinda", "2026-12-14", "paid", 40_000, 1],
      ["kira", "2026-12-14", "missed", 20_000, 1],
    ])
  })

  it("takes advances off a draft and uses the latest days", () => {
    expect(
      summary(
        crew({
          attendance: [
            { workerId: "ann", date: "2026-12-14", halfDays: 2 },
            { workerId: "ann", date: "2026-12-15", halfDays: 2 },
          ],
          payRuns: [
            run("ntinda", "2026-12-14", {
              status: "draft",
              lines: [line("ann", 2, 15_000)],
            }),
          ],
        })
      )
    ).toEqual([["ntinda", "2026-12-14", "missed", 65_000, 1]])
  })

  it("doesn't call a week missed because a worker has changed project since", () => {
    const attendance = [{ workerId: "ann", date: "2026-12-14", halfDays: 2 }]
    const payRuns = [run("ntinda", "2026-12-14", { lines: [line("ann", 2)] })]
    const paid = [["ntinda", "2026-12-14", "paid", 40_000, 1]]
    const moved = [at("ann", "kira")]
    expect(summary(crew({ workers: moved, attendance, payRuns }))).toEqual(paid)
    attendance.push({ workerId: "ann", date: "2026-12-16", halfDays: 1 })
    expect(
      summary(crew({ workers: moved, attendance, payRuns }))
    ).toContainEqual(["kira", "2026-12-14", "missed", 20_000, 1])
  })

  it("leaves out projects and workers a pay run can't be made for", () => {
    expect(
      summary(
        crew({
          workers: [at("ann", "done"), at("ben", "kira", { archived: true })],
          attendance: [
            { workerId: "ann", date: "2026-12-14", halfDays: 2 },
            { workerId: "ben", date: "2026-12-14", halfDays: 2 },
          ],
        })
      )
    ).toEqual([])
  })
})

describe("wageLine", () => {
  const project = {
    id: "p1",
    lines: [
      { id: "roof", name: "Roofing" },
      { id: "site", name: "Site labour" },
      { id: "admin", name: "Administration" },
    ],
  }
  it("finds a line named for labour", () => {
    expect(labourLine(project.lines)?.id).toBe("site")
    expect(labourLine([{ id: "x", name: "Payroll" }])?.id).toBe("x")
    expect(labourLine([{ id: "x", name: "Roofing" }])).toBeUndefined()
    expect(wageLine(payroll({}), project)?.id).toBe("site")
  })
  it("prefers the line saved on the workers, then the run's own", () => {
    const saved = payroll({ workers: [worker("w", { budgetItemId: "admin" })] })
    expect(wageLine(saved, project)?.id).toBe("admin")
    expect(
      wageLine(saved, project, {
        periodType: "weekly",
        run: { lineId: "roof" } as PayrollRun,
      })?.id
    ).toBe("roof")
  })
  it("ignores a saved line that was removed", () => {
    const saved = payroll({ workers: [worker("w", { budgetItemId: "gone" })] })
    expect(wageLine(saved, project)?.id).toBe("site")
  })
})
