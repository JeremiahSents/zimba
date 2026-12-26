import { readMobileWorkspaceUseCase } from "../mobile/read-workspace"
import { toPayslip, wageFigures } from "../payroll/documents"
import { readPayrollUseCase } from "../payroll/payroll"
import {
  periodLabel,
  type WagePeriod,
  wageLine,
  wagePeriods,
} from "../payroll/periods"
import type { PayrollWorker } from "../payroll/schemas"
import { notFoundError, validationError } from "../shared/application-error"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { projectReportInputSchema, reportRangeLabel } from "./schemas"

const cents = (amount: number) => Math.round(amount * 100)
const sum = <T>(rows: T[], value: (row: T) => number) =>
  rows.reduce((total, row) => total + value(row), 0)

/** Before any record the app can hold. */
const beginning = "2000-01-01"

/** The figures for one project over a period, ready for the report template. */
export async function readProjectReportUseCase(
  ctx: ResolvedWorkspaceContext,
  rawInput: unknown
) {
  const parsed = projectReportInputSchema.safeParse(rawInput)
  if (!parsed.success) validationError("Choose a project, period and sections.")
  const { projectId, to } = parsed.data
  const from = parsed.data.from ?? beginning
  const include = new Set(parsed.data.sections)
  const [workspace, payroll] = await Promise.all([
    readMobileWorkspaceUseCase(ctx),
    include.has("payroll") || include.has("payslips")
      ? readPayrollUseCase(ctx, from)
      : null,
  ])
  const project = workspace.projects.find((q) => q.id === projectId)
  if (!project) notFoundError("Project not found.")
  const inPeriod = (date: string) => {
    const day = date.slice(0, 10)
    return day >= from && day <= to
  }
  const ledger = workspace.expenses.filter((e) => e.projectId === projectId)
  const expenses = ledger
    .filter((e) => inPeriod(e.date))
    .sort((x, y) => x.date.localeCompare(y.date))
  const payments = ledger
    .flatMap((e) =>
      e.payments
        .filter((p) => inPeriod(p.date))
        .map((p) => ({
          date: p.date,
          payee: e.supplierId ? e.supplier : "Wages",
          method: p.method,
          reference: null,
          amountCents: cents(p.amount),
        }))
    )
    .sort((x, y) => x.date.localeCompare(y.date))
  const spentCents = sum(expenses, (e) => cents(e.amount))

  // Runs count when they cover any of the period or were paid in it, so every
  // wage inside the period's expenses has its run on the report.
  const paidInPeriod = (row: WagePeriod) =>
    Boolean(row.run?.paidAt && inPeriod(row.run.paidAt))
  const runs = payroll
    ? wagePeriods(
        payroll,
        // A closed project can still owe wages, and a report has to say so.
        [{ id: projectId, status: "active" }],
        to
      ).filter(
        (row) =>
          row.projectId === projectId &&
          ((row.periodEnd >= from && row.periodStart <= to) ||
            paidInPeriod(row))
      )
    : []
  const workers = new Map(payroll?.workers.map((w) => [w.id, w]))
  const lineName = (row: WagePeriod) =>
    (payroll && wageLine(payroll, project, row)?.name) ?? null

  return {
    organizationName: workspace.name,
    projectName: project.name,
    location: project.location,
    currency: project.currency,
    periodLabel: reportRangeLabel(parsed.data),
    generatedAt: new Date().toISOString(),
    budgetCents: cents(project.budget),
    spentCents,
    paidCents: sum(payments, (p) => p.amountCents),
    lines: include.has("lines")
      ? project.lines.map((l) => ({
          name: l.name,
          budgetCents: cents(l.budget),
          spentCents: cents(l.spent),
        }))
      : undefined,
    expenses: include.has("expenses")
      ? expenses.map((e) => ({
          date: e.date,
          supplier: e.supplierId ? e.supplier : "Wages",
          description: e.items.map((i) => i.description).join(", "),
          amountCents: cents(e.amount),
          paidCents: cents(e.paid),
        }))
      : undefined,
    payments: include.has("payments") ? payments : undefined,
    payroll: include.has("payroll")
      ? payrollSection({ runs, workers, spentCents, paidInPeriod, lineName })
      : undefined,
    payslips: include.has("payslips")
      ? runs.flatMap((row) =>
          row.lines.map((line) =>
            toPayslip(
              {
                organizationName: workspace.name,
                projectName: project.name,
                currency: project.currency,
                budgetLineName: lineName(row),
                run: documentRun(row),
              },
              line,
              workers.get(line.workerId)
            )
          )
        )
      : undefined,
  }
}

function payrollSection({
  runs,
  workers,
  spentCents,
  paidInPeriod,
  lineName,
}: {
  runs: WagePeriod[]
  workers: Map<string, PayrollWorker>
  spentCents: number
  paidInPeriod: (row: WagePeriod) => boolean
  lineName: (row: WagePeriod) => string | null
}) {
  const totals = (lines: WagePeriod["lines"]) => {
    const pay = lines.map((line) => wageFigures(line))
    return {
      days: sum(pay, (p) => p.days),
      grossCents: sum(pay, (p) => p.grossCents),
      advanceCents: sum(pay, (p) => p.advanceCents),
      netCents: sum(pay, (p) => p.netCents),
    }
  }
  const byWorker = new Map<string, WagePeriod["lines"]>()
  for (const line of runs.flatMap((row) => row.lines))
    byWorker.set(line.workerId, [...(byWorker.get(line.workerId) ?? []), line])
  const net = (match: (row: WagePeriod) => boolean) =>
    sum(runs.filter(match), (row) => totals(row.lines).netCents)
  const isPaid = (row: WagePeriod) => row.status === "paid"
  const unpaidCents = net((row) => !isPaid(row))
  return {
    runs: runs.map((row) => ({
      periodType: row.periodType,
      periodLabel: periodLabel(row),
      budgetLineName: lineName(row),
      workers: row.lines.length,
      ...totals(row.lines),
      status: documentRun(row).status,
      method: row.run?.method ?? null,
      paidAt: row.run?.paidAt ?? null,
    })),
    workers: [...byWorker]
      .map(([id, lines]) => ({
        name: workers.get(id)?.name ?? "Removed worker",
        trade: workers.get(id)?.trade ?? "",
        ...totals(lines),
      }))
      .sort((x, y) => x.name.localeCompare(y.name)),
    totals: totals(runs.flatMap((row) => row.lines)),
    /** Already inside `spentCents`, because it was paid in the period. */
    paidInSpendCents: net((row) => isPaid(row) && paidInPeriod(row)),
    /** For days in the period, but paid outside it. */
    paidOutsideCents: net((row) => isPaid(row) && !paidInPeriod(row)),
    unpaidCents,
    spentWithUnpaidCents: spentCents + unpaidCents,
  }
}

/** The run behind some wages, or a draft for days that have none yet. */
function documentRun(row: WagePeriod) {
  const { periodType, periodStart, periodEnd, run } = row
  return {
    periodType,
    periodStart,
    periodEnd,
    status: run?.status ?? ("draft" as const),
    method: run?.method ?? null,
    reference: run?.reference ?? null,
    paidAt: run?.paidAt ?? null,
    paidBy: run?.paidBy ?? null,
  }
}
