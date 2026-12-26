import type {
  MobilePayroll,
  PayBasis,
  PayPeriod,
  PayrollRun,
  PayrollWorker,
  PeriodType,
} from "./schemas"

export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Monday of the week that holds `isoDate`, as YYYY-MM-DD. */
export function weekStartOf(isoDate: string) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  return addDays(isoDate, -((d.getUTCDay() + 6) % 7))
}

/** The 1st of the month `months` away from the one that holds `isoDate`. */
export function monthStartOf(isoDate: string, months = 0) {
  const [year = 0, month = 1] = isoDate.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1 + months, 1))
    .toISOString()
    .slice(0, 10)
}

/** Monthly staff are paid by calendar month, everyone else Monday to Sunday. */
export const periodTypeOf = (payBasis: PayBasis): PeriodType =>
  payBasis === "month" ? "monthly" : "weekly"

/** The week or month that holds `isoDate`. */
export function payPeriodOf(
  periodType: PeriodType,
  isoDate: string
): PayPeriod {
  if (periodType === "monthly")
    return {
      periodType,
      periodStart: monthStartOf(isoDate),
      periodEnd: addDays(monthStartOf(isoDate, 1), -1),
    }
  const periodStart = weekStartOf(isoDate)
  return { periodType, periodStart, periodEnd: addDays(periodStart, 6) }
}

const holds = (period: PayPeriod, date: string) =>
  date >= period.periodStart && date <= period.periodEnd

/** ISO week number of the week starting on Monday `start`. */
export function weekNumber(start: string) {
  const thursday = addDays(start, 3)
  const first = weekStartOf(`${thursday.slice(0, 4)}-01-04`)
  return 1 + Math.round((Date.parse(start) - Date.parse(first)) / 604_800_000)
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  })
  return (isoDate: string) => formatter.format(new Date(isoDate))
}
const dayMonth = format({ day: "numeric", month: "short" })
const monthYear = format({ month: "short", year: "numeric" })

/** "Week 51" or "Dec 2026". */
export const periodName = (period: PayPeriod) =>
  period.periodType === "monthly"
    ? monthYear(period.periodStart)
    : `Week ${weekNumber(period.periodStart)}`

/** "14 Dec – 20 Dec". */
export const periodRange = (period: PayPeriod) =>
  `${dayMonth(period.periodStart)} – ${dayMonth(period.periodEnd)}`

/** "Week 51 · 14 Dec – 20 Dec 2026", for documents read long afterwards. */
export const periodLabel = (period: PayPeriod) =>
  `${periodName(period)} · ${periodRange(period)} ${period.periodEnd.slice(0, 4)}`

const workingDays = { day: 1, task: 1, week: 6, month: 26 } as const

/**
 * What the logged days earn, in cents. A week's rate covers six working days
 * and a month's covers 26, so part of a period earns its share of the rate.
 */
export function earnedCents(
  payBasis: PayBasis,
  rateCents: number,
  halfDays: number
) {
  return Math.round((rateCents * halfDays) / (2 * workingDays[payBasis]))
}

/** `earnedCents` for a worker whose rate is in whole units, as clients hold it. */
export const earned = (
  worker: Pick<PayrollWorker, "payBasis" | "rate">,
  halfDays: number
) => earnedCents(worker.payBasis, Math.round(worker.rate * 100), halfDays) / 100

export const payBasisLabels: Record<PayBasis, string> = {
  day: "Per day",
  week: "Per week",
  month: "Per month",
  task: "Per task",
}

const rateUnits: Record<PayBasis, string> = {
  day: "day",
  week: "wk",
  month: "mo",
  task: "task",
}
const whole = (amount: number) => Math.round(amount).toLocaleString("en-US")

/** "500,000/mo · ~19,231/day", so a weekly or monthly rate reads as a day's pay. */
export function rateLabel(worker: Pick<PayrollWorker, "payBasis" | "rate">) {
  const rate = `${whole(worker.rate)}/${rateUnits[worker.payBasis]}`
  return worker.payBasis === "week" || worker.payBasis === "month"
    ? `${rate} · ~${whole(earned(worker, 2))}/day`
    : rate
}

export function daysText(halfDays: number) {
  const days = halfDays / 2
  return `${days} ${days === 1 ? "day" : "days"}`
}

/** "3 days", or "Salary" for pay that isn't worked out from logged days. */
export const workText = (halfDays: number) =>
  halfDays ? daysText(halfDays) : "Salary"

/** One worker's share of a run that has been paid. */
export type PaidLine = PayPeriod & {
  projectId: string
  workerId: string
  /** A salary settles the whole period, however many days were logged. */
  salary: boolean
  halfDays: number
}

export const paidLinesOf = (payRuns: PayrollRun[]): PaidLine[] =>
  payRuns
    .filter((run) => run.status === "paid")
    .flatMap((run) =>
      run.lines.map(({ workerId, halfDays }) => ({
        projectId: run.projectId,
        periodType: run.periodType,
        periodStart: run.periodStart,
        periodEnd: run.periodEnd,
        salary: Boolean(run.salaryWorkerId),
        workerId,
        halfDays,
      }))
    )

/**
 * Whether a worker's day can no longer change: their project has paid their
 * kind of period, they were paid a salary for it, or they were paid for that
 * day before their pay basis moved between weekly and monthly.
 */
export function isDayPaid(
  worker: Pick<PayrollWorker, "id" | "projectId" | "payBasis">,
  date: string,
  paid: PaidLine[]
) {
  const periodType = periodTypeOf(worker.payBasis)
  return paid.some(
    (line) =>
      holds(line, date) &&
      (line.periodType === periodType && !line.salary
        ? line.projectId === worker.projectId
        : line.workerId === worker.id)
  )
}

/**
 * Half days a worker is still owed for a period, so nobody is paid twice after
 * a salary, changing project mid-period or moving between weekly and monthly pay.
 */
export function unpaidHalfDays(
  workerId: string,
  days: { date: string; halfDays: number }[],
  period: PayPeriod,
  paid: PaidLine[]
) {
  const mine = paid.filter((line) => line.workerId === workerId)
  const settled = mine.filter(
    (l) => l.salary || l.periodType !== period.periodType
  )
  const logged = days
    .filter((d) => holds(period, d.date))
    .filter((d) => !settled.some((line) => holds(line, d.date)))
    .reduce((sum, d) => sum + d.halfDays, 0)
  const covered = mine
    .filter(
      (l) =>
        !l.salary &&
        l.periodType === period.periodType &&
        l.periodStart === period.periodStart
    )
    .reduce((sum, l) => sum + l.halfDays, 0)
  return Math.max(0, logged - covered)
}

/** What one worker is still owed for a period, before advances. */
export function owed(
  payroll: MobilePayroll,
  worker: PayrollWorker,
  period: PayPeriod
) {
  const halfDays = unpaidHalfDays(
    worker.id,
    payroll.attendance.filter((a) => a.workerId === worker.id),
    period,
    paidLinesOf(payroll.payRuns)
  )
  return { halfDays, amount: earned(worker, halfDays) }
}

/** What a monthly worker has been paid for a month, before advances, and what that leaves. */
export function salaryOf(
  payroll: MobilePayroll,
  worker: PayrollWorker,
  month: string
) {
  const { periodStart } = payPeriodOf("monthly", month)
  const paid = payroll.payRuns
    .filter(
      (run) =>
        run.status === "paid" &&
        run.periodType === "monthly" &&
        run.periodStart === periodStart
    )
    .flatMap((run) => run.lines)
    .filter((line) => line.workerId === worker.id)
    .reduce((sum, line) => sum + line.gross, 0)
  return { paid, left: Math.max(0, worker.rate - paid) }
}

/** The people who can be paid a salary: monthly staff on active projects. */
export function salariedWorkers(
  payroll: MobilePayroll,
  projects: { id: string; status: string }[]
) {
  const active = new Set(
    projects.filter((q) => q.status === "active").map((q) => q.id)
  )
  return payroll.workers.filter(
    (w) => !w.archived && w.payBasis === "month" && active.has(w.projectId)
  )
}

/** This month and earlier ones back to the worker's first, a year at most. */
export function salaryMonths(
  worker: Pick<PayrollWorker, "startDate">,
  today: string
) {
  const first = monthStartOf(worker.startDate)
  return Array.from({ length: 12 }, (_, i) => monthStartOf(today, -i))
    .filter((month, i) => !i || month >= first)
    .map((month) => payPeriodOf("monthly", month))
}

export const netOf = (run: PayrollRun) =>
  run.lines.reduce((sum, l) => sum + l.gross - l.advance, 0)

export type WagePeriod = PayPeriod & {
  projectId: string
  status: "due" | "missed" | "paid"
  /** What is left to pay, or was paid, after advances. */
  amount: number
  workers: number
  /** Each worker's wages: worked out from the days logged until the run is paid. */
  lines: PayrollRun["lines"]
  run?: PayrollRun
}

/**
 * Every project week and month with wages, newest first. The current period is
 * due, an earlier one with no paid run is missed. Unpaid amounts match what the
 * server puts on the pay run: days logged, less advances and days already paid.
 */
export function wagePeriods(
  payroll: MobilePayroll,
  projects: { id: string; status: string }[],
  today: string
): WagePeriod[] {
  const key = (projectId: string, period: PayPeriod) =>
    `${projectId}:${period.periodType}:${period.periodStart}`
  const runs = new Map(
    payroll.payRuns
      .filter((r) => !r.salaryWorkerId)
      .map((r) => [key(r.projectId, r), r])
  )
  const paid = paidLinesOf(payroll.payRuns)
  const active = new Set(
    projects.filter((q) => q.status === "active").map((q) => q.id)
  )
  const days = new Map<string, MobilePayroll["attendance"]>()
  for (const day of payroll.attendance) {
    const mine = days.get(day.workerId)
    if (mine) mine.push(day)
    else days.set(day.workerId, [day])
  }
  const unpaid = new Map<string, WagePeriod>()
  for (const worker of payroll.workers) {
    if (worker.archived || !active.has(worker.projectId)) continue
    const logged = days.get(worker.id) ?? []
    const periodType = periodTypeOf(worker.payBasis)
    const starts = new Map(
      logged.map(({ date }) => {
        const period = payPeriodOf(periodType, date)
        return [period.periodStart, period]
      })
    )
    for (const period of starts.values()) {
      // A period that began before the loaded days would come out short.
      if (period.periodStart < payroll.since) continue
      const k = key(worker.projectId, period)
      const run = runs.get(k)
      if (run?.status === "paid") continue
      const halfDays = unpaidHalfDays(worker.id, logged, period, paid)
      const gross = earned(worker, halfDays)
      if (!gross) continue
      const advance = Math.min(
        run?.lines.find((l) => l.workerId === worker.id)?.advance ?? 0,
        gross
      )
      const row = unpaid.get(k) ?? {
        ...period,
        projectId: worker.projectId,
        status: holds(period, today) ? "due" : "missed",
        amount: 0,
        workers: 0,
        lines: [],
        run,
      }
      row.amount += gross - advance
      row.workers += 1
      row.lines.push({
        workerId: worker.id,
        halfDays,
        payBasis: worker.payBasis,
        rate: worker.rate,
        gross,
        advance,
      })
      unpaid.set(k, row)
    }
  }
  return [
    ...unpaid.values(),
    ...payroll.payRuns
      .filter((run) => run.status === "paid")
      .map(
        (run): WagePeriod => ({
          projectId: run.projectId,
          periodType: run.periodType,
          periodStart: run.periodStart,
          periodEnd: run.periodEnd,
          status: "paid",
          amount: netOf(run),
          workers: run.lines.length,
          lines: run.lines,
          run,
        })
      ),
  ].sort(
    (x, y) =>
      y.periodEnd.localeCompare(x.periodEnd) ||
      y.periodType.localeCompare(x.periodType) ||
      y.amount - x.amount
  )
}

/** "3 workers", or the person's name when it is one worker's salary. */
export function whoText(
  period: Pick<WagePeriod, "workers" | "run">,
  workers: Pick<PayrollWorker, "id" | "name">[]
) {
  const id = period.run?.salaryWorkerId
  if (id)
    return `${workers.find((w) => w.id === id)?.name ?? "Removed worker"} · Salary`
  return `${period.workers} ${period.workers === 1 ? "worker" : "workers"}`
}

type Line = { id: string; name: string }

/** The budget line named for labour or payroll, if the project has one. */
export const labourLine = <T extends Line>(lines: T[]) =>
  lines.find((l) => /labou?r|payroll|wage/i.test(l.name))

/** The line saved on a worker, or the project's labour line. */
export const workerLine = <T extends Line>(
  worker: Pick<PayrollWorker, "budgetItemId">,
  lines: T[]
) => lines.find((l) => l.id === worker.budgetItemId) ?? labourLine(lines)

/**
 * The line a project's wages are charged to: the draft run's own choice, then
 * the one its workers were saved with, then a line named for labour, then the
 * last run's.
 */
export function wageLine<T extends Line>(
  payroll: MobilePayroll,
  project: { id: string; lines: T[] },
  period?: Pick<WagePeriod, "periodType" | "run">
) {
  const line = (id?: string | null) => project.lines.find((l) => l.id === id)
  const saved = payroll.workers.find(
    (w) =>
      !w.archived &&
      w.projectId === project.id &&
      (!period || periodTypeOf(w.payBasis) === period.periodType) &&
      line(w.budgetItemId)
  )
  return (
    line(period?.run?.lineId) ??
    line(saved?.budgetItemId) ??
    labourLine(project.lines) ??
    line(payroll.payRuns.find((r) => r.projectId === project.id)?.lineId)
  )
}
