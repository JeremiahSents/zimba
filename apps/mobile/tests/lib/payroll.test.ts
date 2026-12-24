import type { MobilePayroll } from "@workspace/api/schemas"
import { expect, it } from "vitest"
import { type PayRun, payWeeks, type Worker } from "@/lib/payroll"

const week = "2026-12-21"
const projects = [
  { id: "ntinda", status: "active" },
  { id: "kira", status: "active" },
  { id: "done", status: "completed" },
]
const worker = (id: string, projectId: string, over = {}): Worker => ({
  id,
  projectId,
  name: id,
  trade: "Mason",
  phone: null,
  payBasis: "day",
  rate: 40_000,
  startDate: "2026-01-01",
  archived: false,
  ...over,
})
const run = (projectId: string, periodStart: string, over = {}): PayRun => ({
  id: `${projectId}-${periodStart}`,
  projectId,
  lineId: "labour",
  periodStart,
  periodEnd: periodStart,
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
const payroll = (over: Partial<MobilePayroll>): MobilePayroll => ({
  canPay: true,
  workers: [worker("ann", "ntinda"), worker("ben", "kira")],
  attendance: [],
  payRuns: [],
  ...over,
})
const summary = (p: MobilePayroll) =>
  payWeeks(p, projects, week).map((w) => [
    w.projectId,
    w.start,
    w.status,
    w.amount,
    w.workers,
  ])

it("splits logged weeks into due, missed and paid", () => {
  expect(
    summary(
      payroll({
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
      payroll({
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
  const moved = [worker("ann", "kira")]
  expect(summary(payroll({ workers: moved, attendance, payRuns }))).toEqual(
    paid
  )
  attendance.push({ workerId: "ann", date: "2026-12-16", halfDays: 1 })
  expect(
    summary(payroll({ workers: moved, attendance, payRuns }))
  ).toContainEqual(["kira", "2026-12-14", "missed", 20_000, 1])
})

it("leaves out projects and workers a pay run can't be made for", () => {
  expect(
    summary(
      payroll({
        workers: [
          worker("ann", "done"),
          worker("ben", "kira", { archived: true }),
        ],
        attendance: [
          { workerId: "ann", date: "2026-12-14", halfDays: 2 },
          { workerId: "ben", date: "2026-12-14", halfDays: 2 },
        ],
      })
    )
  ).toEqual([])
})
