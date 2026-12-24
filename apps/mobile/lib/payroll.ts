import {
  addDays,
  type MobilePayroll,
  type MobileWorkspace,
  type PayBasis,
  unpaidHalfDays,
  weeklyGrossCents,
  weekStartOf,
} from "@workspace/api/schemas"
import { today } from "@/lib/ledger"

export type Worker = MobilePayroll["workers"][number]
export type PayRun = MobilePayroll["payRuns"][number]
export { addDays, type MobilePayroll, weekStartOf }

export const bases: { key: PayBasis; label: string; unit: string }[] = [
  { key: "day", label: "Per day", unit: "day" },
  { key: "week", label: "Per week", unit: "week" },
  { key: "month", label: "Per month", unit: "month" },
  { key: "task", label: "Per task", unit: "task" },
]
export const unitOf = (basis: PayBasis) =>
  bases.find((b) => b.key === basis)?.unit ?? basis

export const thisWeek = () => weekStartOf(today())

const short = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})
export function weekLabel(start: string) {
  return `${short.format(new Date(`${start}T00:00:00Z`))} – ${short.format(new Date(`${addDays(start, 6)}T00:00:00Z`))}`
}
export function weekNumber(start: string) {
  const d = new Date(`${start}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 3)
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  return (
    1 +
    Math.round(
      ((d.getTime() - firstThursday.getTime()) / 86400000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7
    )
  )
}

export function daysText(halfDays: number) {
  const days = halfDays / 2
  return `${days} ${days === 1 ? "day" : "days"}`
}

export function halfDaysInWeek(
  payroll: MobilePayroll,
  workerId: string,
  start: string
) {
  const end = addDays(start, 6)
  return payroll.attendance
    .filter((a) => a.workerId === workerId && a.date >= start && a.date <= end)
    .reduce((sum, a) => sum + a.halfDays, 0)
}

/** What a worker has earned so far in the week starting `start`. */
export function owed(payroll: MobilePayroll, worker: Worker, start: string) {
  const halfDays = halfDaysInWeek(payroll, worker.id, start)
  return {
    halfDays,
    amount:
      weeklyGrossCents(
        worker.payBasis,
        Math.round(worker.rate * 100),
        halfDays
      ) / 100,
  }
}

export const net = (run: PayRun) =>
  run.lines.reduce((sum, l) => sum + l.gross - l.advance, 0)

export type PayWeek = {
  projectId: string
  start: string
  status: "due" | "missed" | "paid"
  amount: number
  workers: number
  run?: PayRun
}

/** The server sends attendance for this week and the eight before it. */
const weeksLoaded = 9

/**
 * Every project week with wages, newest first. This week is due, an earlier
 * week with no paid run is missed. Unpaid amounts match what the server puts on
 * the pay run: days logged, less advances and days another run already paid.
 */
export function payWeeks(
  payroll: MobilePayroll,
  projects: { id: string; status: string }[],
  week = thisWeek()
): PayWeek[] {
  const key = (id: string, start: string) => `${id}:${start}`
  const logged = new Map<string, number>()
  for (const { workerId, date, halfDays } of payroll.attendance) {
    const k = key(workerId, weekStartOf(date))
    logged.set(k, (logged.get(k) ?? 0) + halfDays)
  }
  const runs = new Map(
    payroll.payRuns.map((run) => [key(run.projectId, run.periodStart), run])
  )
  const paid = payroll.payRuns.filter((run) => run.status === "paid")
  const covered = new Map<string, number>()
  for (const run of paid)
    for (const line of run.lines) {
      const k = key(line.workerId, run.periodStart)
      covered.set(k, (covered.get(k) ?? 0) + line.halfDays)
    }

  const unpaid = projects
    .filter((project) => project.status === "active")
    .flatMap((project) =>
      Array.from({ length: weeksLoaded }, (_, i): PayWeek => {
        const start = addDays(week, -7 * i)
        const run = runs.get(key(project.id, start))
        const wages = payroll.workers
          .filter((w) => !w.archived && w.projectId === project.id)
          .map((w) => {
            const k = key(w.id, start)
            const gross =
              weeklyGrossCents(
                w.payBasis,
                Math.round(w.rate * 100),
                unpaidHalfDays(
                  w.payBasis,
                  logged.get(k) ?? 0,
                  covered.get(k) ?? 0
                )
              ) / 100
            const advance =
              run?.lines.find((l) => l.workerId === w.id)?.advance ?? 0
            return { gross, net: gross - Math.min(advance, gross) }
          })
          .filter(({ gross }) => gross > 0)
        return {
          projectId: project.id,
          start,
          status: start === week ? "due" : "missed",
          amount: wages.reduce((sum, w) => sum + w.net, 0),
          workers: wages.length,
          run,
        }
      })
    )
    .filter(({ run, workers }) => run?.status !== "paid" && workers > 0)

  return [
    ...unpaid,
    ...paid.map(
      (run): PayWeek => ({
        projectId: run.projectId,
        start: run.periodStart,
        status: "paid",
        amount: net(run),
        workers: run.lines.length,
        run,
      })
    ),
  ].sort((x, y) => y.start.localeCompare(x.start) || y.amount - x.amount)
}

/** Weeks close on Sunday. */
export const dueToday = () => today() === addDays(thisWeek(), 6)
export const dueText = () => (dueToday() ? "Due today" : "Due Sunday")

/** The budget line wages are charged to: one named for labour or payroll, if any. */
export function labourLine(project: MobileWorkspace["projects"][number]) {
  return project.lines.find((l) => /labou?r|payroll|wage/i.test(l.name))
}

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
