import { z } from "zod"
import { readPayrollUseCase } from "../payroll/payroll"
import { notFoundError, validationError } from "../shared/application-error"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { idSchema } from "../shared/schemas"
import { readMobileWorkspaceUseCase } from "./read-workspace"

const sections = ["lines", "expenses", "payments", "payroll"] as const
export const projectReportInputSchema = z
  .object({
    projectId: idSchema,
    from: z.iso.date(),
    to: z.iso.date(),
    sections: z.array(z.enum(sections)).min(1),
  })
  .refine((v) => v.from <= v.to, {
    message: "The period ends before it starts.",
  })

const cents = (amount: number) => Math.round(amount * 100)

/** The figures for one project over a period, ready for the report template. */
export async function readProjectReportUseCase(
  ctx: ResolvedWorkspaceContext,
  rawInput: unknown
) {
  const parsed = projectReportInputSchema.safeParse(rawInput)
  if (!parsed.success) validationError("Choose a project, period and sections.")
  const { projectId, from, to } = parsed.data
  const include = new Set(parsed.data.sections)
  const [workspace, payroll] = await Promise.all([
    readMobileWorkspaceUseCase(ctx),
    include.has("payroll") ? readPayrollUseCase(ctx) : null,
  ])
  const project = workspace.projects.find((q) => q.id === projectId)
  if (!project) notFoundError("Project not found.")
  const inPeriod = (date: string) => {
    const day = date.slice(0, 10)
    return day >= from && day <= to
  }
  const expenses = workspace.expenses
    .filter((e) => e.projectId === projectId && inPeriod(e.date))
    .sort((x, y) => x.date.localeCompare(y.date))
  const payments = workspace.expenses
    .filter((e) => e.projectId === projectId)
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
  return {
    organizationName: workspace.name,
    projectName: project.name,
    location: project.location,
    currency: project.currency,
    budgetCents: cents(project.budget),
    spentCents: expenses.reduce((s, e) => s + cents(e.amount), 0),
    paidCents: payments.reduce((s, p) => s + p.amountCents, 0),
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
    payroll: payroll
      ? payroll.payRuns
          .filter(
            (r) =>
              r.projectId === projectId &&
              r.periodEnd >= from &&
              r.periodStart <= to
          )
          .map((r) => ({
            period: `${r.periodStart} to ${r.periodEnd}`,
            workers: r.lines.length,
            netCents: r.lines.reduce(
              (s, l) => s + cents(l.gross) - cents(l.advance),
              0
            ),
            status: r.status === "paid" ? "Paid" : "Not paid",
          }))
      : undefined,
  }
}
