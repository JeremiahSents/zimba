import {
  addDays,
  type MobilePayroll,
  type MobileWorkspace,
  type PayBasis,
  weeklyGrossCents,
  weekStartOf,
} from "@workspace/api/schemas"
import { today } from "@/lib/ledger"

export type Worker = MobilePayroll["workers"][number]
export type PayRun = MobilePayroll["payRuns"][number]
export { addDays, weekStartOf }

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
