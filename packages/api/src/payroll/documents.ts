import { db } from "@workspace/db"
import {
  findAllocationForProject,
  findProjectForOrganization,
} from "@workspace/db/projects"
import { notFoundError, validationError } from "../shared/application-error"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { readPayrollUseCase } from "./payroll"
import { earnedCents, periodLabel } from "./periods"
import {
  type PayPeriod,
  type PayrollRun,
  type PayrollWorker,
  payRunPdfInputSchema,
  payslipPdfInputSchema,
} from "./schemas"

const cents = (amount: number) => Math.round(amount * 100)

/** A pay run, or wages that have no paid run yet. */
type DocumentRun = PayPeriod &
  Pick<PayrollRun, "status" | "method" | "reference" | "paidAt" | "paidBy">

type RunContext = {
  organizationName: string
  projectName: string
  currency: string
  budgetLineName: string | null
  run: DocumentRun
}

function documentHeader({ run, ...context }: RunContext) {
  return {
    ...context,
    periodLabel: periodLabel(run),
    status: run.status,
    generatedAt: new Date().toISOString(),
    payment:
      run.status === "paid" && run.paidAt
        ? {
            method: run.method ?? "other",
            paidAt: run.paidAt,
            reference: run.reference,
            paidBy: run.paidBy,
          }
        : null,
  }
}

/** What one pay run line comes to, in cents. */
export function wageFigures(
  line: PayrollRun["lines"][number],
  worker?: PayrollWorker
) {
  const rateCents = cents(line.rate)
  return {
    name: worker?.name ?? "Removed worker",
    trade: worker?.trade ?? "",
    payBasis: line.payBasis,
    rateCents,
    dailyCents: earnedCents(line.payBasis, rateCents, 2),
    days: line.halfDays / 2,
    grossCents: cents(line.gross),
    advanceCents: cents(line.advance),
    netCents: cents(line.gross) - cents(line.advance),
  }
}

/** One worker's payslip for a run, ready for the payslip template. */
export function toPayslip(
  context: RunContext,
  line: PayrollRun["lines"][number],
  worker?: PayrollWorker
) {
  return {
    ...documentHeader(context),
    ...wageFigures(line, worker),
    phone: worker?.phone ?? null,
  }
}

async function loadRun(ctx: ResolvedWorkspaceContext, payRunId: string) {
  const payroll = await readPayrollUseCase(ctx)
  const run = payroll.payRuns.find((r) => r.id === payRunId)
  if (!run) notFoundError("Pay run not found.")
  const [[project], [line]] = await Promise.all([
    findProjectForOrganization(db, ctx.organizationId, run.projectId),
    findAllocationForProject(db, ctx.organizationId, run.projectId, run.lineId),
  ])
  if (!project) notFoundError("Project not found.")
  return {
    context: {
      organizationName: ctx.organizationName,
      projectName: project.name,
      currency: project.currency,
      budgetLineName: line?.name ?? null,
      run,
    },
    workers: new Map(payroll.workers.map((w) => [w.id, w])),
  }
}

/** Every worker on a draft or paid run, ready for the payroll sheet template. */
export async function readPayRunPdfDataUseCase(
  ctx: ResolvedWorkspaceContext,
  input: unknown
) {
  const parsed = payRunPdfInputSchema.safeParse(input)
  if (!parsed.success) validationError("Choose a pay run.")
  const { context, workers } = await loadRun(ctx, parsed.data.payRunId)
  return {
    ...documentHeader(context),
    workers: context.run.lines
      .map((line) => wageFigures(line, workers.get(line.workerId)))
      .sort((x, y) => x.name.localeCompare(y.name)),
  }
}

export async function readPayslipPdfDataUseCase(
  ctx: ResolvedWorkspaceContext,
  input: unknown
) {
  const parsed = payslipPdfInputSchema.safeParse(input)
  if (!parsed.success) validationError("Choose a pay run and worker.")
  const { payRunId, workerId } = parsed.data
  const { context, workers } = await loadRun(ctx, payRunId)
  const line = context.run.lines.find((l) => l.workerId === workerId)
  if (!line) notFoundError("That worker isn't on this pay run.")
  return toPayslip(context, line, workers.get(workerId))
}
