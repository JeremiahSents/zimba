import { db } from "@workspace/db"
import { appendAuditEvent } from "@workspace/db/audit"
import type { DatabaseExecutor } from "@workspace/db/executor"
import {
  findPayRunByExpense,
  findPayRunForPeriod,
  findWorker,
  insertPayRun,
  insertWorker,
  linesForPayRun,
  listActiveWorkersForProject,
  listAttendanceBetween,
  listAttendanceSince,
  listPaidHalfDays,
  listPayRunLines,
  listPayRuns,
  listWorkers,
  lockPayRun,
  replacePayRunLines,
  updatePayRun,
  updateWorker,
  upsertAttendance,
} from "@workspace/db/payroll"
import {
  findActiveProjectForOrganization,
  findAllocationForProject,
} from "@workspace/db/projects"
import {
  findReceiptIdByIdempotencyKey,
  insertReceipt,
  insertReceiptLine,
  insertReceiptPayment,
} from "@workspace/db/receipts"
import {
  conflictError,
  notFoundError,
  validationError,
} from "../shared/application-error"
import { requireRole } from "../shared/authorization"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { listTeamUseCase } from "../team/read-team"
import {
  earnedCents,
  isDayPaid,
  monthStartOf,
  type PaidLine,
  payPeriodOf,
  periodName,
  periodTypeOf,
  unpaidHalfDays,
  weekStartOf,
} from "./periods"
import {
  type MobilePayroll,
  type MobilePayrollChange,
  mobilePayrollChangeSchema,
  type PayBasis,
  type PeriodType,
} from "./schemas"

const cents = (amount: number) => Math.round(amount * 100)

async function paidLinesBetween(
  executor: DatabaseExecutor,
  organizationId: string,
  from: string,
  to: string
): Promise<PaidLine[]> {
  const rows = await listPaidHalfDays(executor, organizationId, from, to)
  return rows.map(({ salaryWorkerId, ...row }) => ({
    ...row,
    salary: Boolean(salaryWorkerId),
    periodType: row.periodType as PeriodType,
  }))
}

/** Crew, pay runs and the days logged since `from`, or the last three months. */
export async function readPayrollUseCase(
  ctx: ResolvedWorkspaceContext,
  from = monthStartOf(new Date().toISOString().slice(0, 10), -3)
): Promise<MobilePayroll> {
  const org = ctx.organizationId
  // From the Monday on or before the 1st, so its first week and month are whole.
  const since = weekStartOf(monthStartOf(from))
  const [workers, attendance, runs, lines, team] = await Promise.all([
    listWorkers(db, org),
    listAttendanceSince(db, org, since),
    listPayRuns(db, org),
    listPayRunLines(db, org),
    listTeamUseCase(ctx),
  ])
  const names = new Map(team.members.map((m) => [m.userId, m.name]))
  return {
    canPay: ctx.role === "owner" || ctx.role === "accountant",
    since,
    workers: workers.map((w) => ({
      id: w.id,
      projectId: w.projectId,
      budgetItemId: w.budgetItemId,
      name: w.name,
      trade: w.trade,
      phone: w.phone,
      payBasis: w.payBasis as PayBasis,
      rate: w.rateCents / 100,
      startDate: w.startDate,
      archived: Boolean(w.archivedAt),
    })),
    attendance: attendance.map((a) => ({
      workerId: a.workerId,
      date: a.date,
      halfDays: a.halfDays,
    })),
    payRuns: runs.map((run) => ({
      id: run.id,
      projectId: run.projectId,
      lineId: run.budgetItemId,
      salaryWorkerId: run.salaryWorkerId,
      periodType: run.periodType as PeriodType,
      periodStart: run.periodStart,
      periodEnd: run.periodEnd,
      status: run.status === "paid" ? "paid" : "draft",
      expenseId: run.expenseId,
      method: run.method,
      reference: run.reference,
      paidAt: run.paidAt?.toISOString() ?? null,
      paidBy: run.paidBy ? (names.get(run.paidBy) ?? null) : null,
      lines: lines
        .filter((line) => line.payRunId === run.id)
        .map((line) => ({
          workerId: line.workerId,
          halfDays: line.halfDays,
          payBasis: line.payBasis as PayBasis,
          rate: line.rateCents / 100,
          gross: line.grossCents / 100,
          advance: line.advanceCents / 100,
        })),
    })),
  }
}

export async function changePayrollUseCase(
  ctx: ResolvedWorkspaceContext,
  input: unknown
): Promise<{ id: string }> {
  requireRole(ctx.role, ["owner", "site_manager", "accountant"])
  const parsed = mobilePayrollChangeSchema.safeParse(input)
  if (!parsed.success) validationError("Check the worker, days and amounts.")
  const change = parsed.data
  const org = ctx.organizationId

  switch (change.action) {
    case "worker": {
      const { details } = change
      return db.transaction(async (tx) => {
        const [project] = await findActiveProjectForOrganization(
          tx,
          org,
          details.projectId
        )
        if (!project) notFoundError("Project not found.")
        if (details.budgetItemId) {
          const [line] = await findAllocationForProject(
            tx,
            org,
            details.projectId,
            details.budgetItemId
          )
          if (!line) validationError("Choose a budget line on this project.")
        }
        const values = {
          projectId: details.projectId,
          budgetItemId: details.budgetItemId,
          name: details.name,
          trade: details.trade,
          phone: details.phone || null,
          payBasis: details.payBasis,
          rateCents: cents(details.rate),
          startDate: details.startDate,
        }
        let id = change.id
        if (id) {
          const [before] = await findWorker(tx, org, id)
          if (!before) notFoundError("Worker not found.")
          await updateWorker(tx, org, id, values)
          if (
            before.rateCents !== values.rateCents ||
            before.payBasis !== values.payBasis
          )
            await appendAuditEvent(tx, {
              organizationId: org,
              actorId: ctx.userId,
              action: "payroll.rate_change",
              entityType: "worker",
              entityId: id,
              changes: {
                from: {
                  payBasis: before.payBasis,
                  rateCents: before.rateCents,
                },
                to: { payBasis: values.payBasis, rateCents: values.rateCents },
              },
            })
        } else {
          const [created] = await insertWorker(tx, {
            ...values,
            organizationId: org,
          })
          if (!created) throw new Error("Worker insert failed")
          id = created.id
          await appendAuditEvent(tx, {
            organizationId: org,
            actorId: ctx.userId,
            action: "payroll.worker_add",
            entityType: "worker",
            entityId: id,
            changes: { name: values.name, rateCents: values.rateCents },
          })
        }
        return { id }
      })
    }
    case "archiveWorker": {
      const [row] = await updateWorker(db, org, change.id, {
        archivedAt: new Date(),
      })
      if (!row) notFoundError("Worker not found.")
      return { id: row.id }
    }
    case "attendance": {
      const ids = [...new Set(change.entries.map((e) => e.workerId))]
      const workers = await listWorkers(db, org)
      const known = new Set(workers.map((w) => w.id))
      if (ids.some((id) => !known.has(id)))
        validationError("A worker does not belong to this workspace.")
      const paid = await paidLinesBetween(db, org, change.date, change.date)
      const locked = workers.find(
        (w) =>
          ids.includes(w.id) &&
          isDayPaid(
            { ...w, payBasis: w.payBasis as PayBasis },
            change.date,
            paid
          )
      )
      if (locked)
        conflictError(
          `${locked.name} is already paid for this day, so it can't change.`
        )
      await upsertAttendance(
        db,
        change.entries.map((e) => ({
          organizationId: org,
          workerId: e.workerId,
          date: change.date,
          halfDays: e.halfDays,
          recordedBy: ctx.userId,
        }))
      )
      return { id: change.date }
    }
    case "prepare": {
      const period = payPeriodOf(change.periodType, change.periodStart)
      const { periodType, periodStart, periodEnd } = period
      return db.transaction(async (tx) => {
        const [project] = await findActiveProjectForOrganization(
          tx,
          org,
          change.projectId
        )
        if (!project) notFoundError("Project not found.")
        const [line] = await findAllocationForProject(
          tx,
          org,
          change.projectId,
          change.lineId
        )
        if (!line) validationError("Choose a budget line on this project.")
        const [existing] = await findPayRunForPeriod(
          tx,
          org,
          change.projectId,
          periodType,
          periodStart
        )
        if (existing?.status === "paid") return { id: existing.id }
        const id =
          existing?.id ??
          (
            await insertPayRun(tx, {
              organizationId: org,
              projectId: change.projectId,
              budgetItemId: change.lineId,
              ...period,
            })
          )[0]?.id
        if (!id) throw new Error("Pay run insert failed")
        if (existing)
          await updatePayRun(tx, org, id, { budgetItemId: change.lineId })
        const advances = new Map(
          (await linesForPayRun(tx, org, id)).map((l) => [
            l.workerId,
            l.advanceCents,
          ])
        )
        const workers = (
          await listActiveWorkersForProject(tx, org, change.projectId)
        )
          .map((w) => ({ ...w, payBasis: w.payBasis as PayBasis }))
          .filter((w) => periodTypeOf(w.payBasis) === periodType)
        const attendance = await listAttendanceBetween(
          tx,
          org,
          workers.map((w) => w.id),
          periodStart,
          periodEnd
        )
        const paid = await paidLinesBetween(tx, org, periodStart, periodEnd)
        const rows = workers
          .map((w) => {
            const halfDays = unpaidHalfDays(
              w.id,
              attendance.filter((a) => a.workerId === w.id),
              period,
              paid
            )
            const grossCents = earnedCents(w.payBasis, w.rateCents, halfDays)
            return {
              workerId: w.id,
              halfDays,
              payBasis: w.payBasis,
              rateCents: w.rateCents,
              grossCents,
              advanceCents: Math.min(advances.get(w.id) ?? 0, grossCents),
            }
          })
          .filter((row) => row.grossCents > 0)
        await replacePayRunLines(tx, org, id, rows)
        return { id }
      })
    }
    case "advance": {
      return db.transaction(async (tx) => {
        const [run] = await lockPayRun(tx, org, change.payRunId)
        if (!run) notFoundError("Pay run not found.")
        if (run.status === "paid")
          conflictError("This pay run is already paid.")
        const lines = await linesForPayRun(tx, org, run.id)
        const line = lines.find((l) => l.workerId === change.workerId)
        if (!line) validationError("That worker isn't on this pay run.")
        const advanceCents = cents(change.advance)
        if (advanceCents > line.grossCents)
          validationError("An advance can't be more than the wages.")
        await replacePayRunLines(
          tx,
          org,
          run.id,
          lines
            .map(toLineValues)
            .map((l) =>
              l.workerId === change.workerId ? { ...l, advanceCents } : l
            )
        )
        return { id: run.id }
      })
    }
    case "pay": {
      requireRole(ctx.role, ["owner", "accountant"])
      return db.transaction(async (tx) => {
        const [run] = await lockPayRun(tx, org, change.payRunId)
        if (!run) notFoundError("Pay run not found.")
        if (run.status === "paid") return { id: run.id }
        const [project] = await findActiveProjectForOrganization(
          tx,
          org,
          run.projectId
        )
        if (!project) notFoundError("Project not found.")
        const names = new Map(
          (await listWorkers(tx, org)).map((w) => [w.id, w.name])
        )
        const wages = (await linesForPayRun(tx, org, run.id)).map((l) => ({
          description: `Wages · ${names.get(l.workerId) ?? "Worker"} · ${run.periodStart} to ${run.periodEnd}`,
          netCents: l.grossCents - l.advanceCents,
        }))
        await settleRun(tx, ctx, run, project, wages, change)
        return { id: run.id }
      })
    }
    case "paySalary": {
      requireRole(ctx.role, ["owner", "accountant"])
      return db.transaction(async (tx) => {
        const expenseId = await findReceiptIdByIdempotencyKey(
          tx,
          org,
          change.idempotencyKey
        )
        const [done] = expenseId
          ? await findPayRunByExpense(tx, org, expenseId)
          : []
        if (done) return done
        const [worker] = await findWorker(tx, org, change.workerId)
        if (!worker || worker.archivedAt) notFoundError("Worker not found.")
        if (worker.payBasis !== "month")
          validationError(
            `${worker.name} isn't paid by the month. Log their days instead.`
          )
        const { projectId } = worker
        const [project] = await findActiveProjectForOrganization(
          tx,
          org,
          projectId
        )
        if (!project) notFoundError("Project not found.")
        const [line] = await findAllocationForProject(
          tx,
          org,
          projectId,
          change.lineId
        )
        if (!line) validationError("Choose a budget line on this project.")
        const period = payPeriodOf("monthly", change.month)
        const { periodType, periodStart } = period
        // The salary settles the month, so a draft can't pay its days as well.
        const [open] = await findPayRunForPeriod(
          tx,
          org,
          projectId,
          periodType,
          periodStart
        )
        const [draft] = open ? await lockPayRun(tx, org, open.id) : []
        if (draft?.status === "draft")
          await replacePayRunLines(
            tx,
            org,
            draft.id,
            (await linesForPayRun(tx, org, draft.id))
              .filter((l) => l.workerId !== worker.id)
              .map(toLineValues)
          )
        const run = { projectId, budgetItemId: change.lineId }
        const [created] = await insertPayRun(tx, {
          ...run,
          ...period,
          organizationId: org,
          salaryWorkerId: worker.id,
        })
        if (!created) throw new Error("Pay run insert failed")
        const grossCents = cents(change.amount)
        await replacePayRunLines(tx, org, created.id, [
          {
            workerId: worker.id,
            halfDays: 0,
            payBasis: worker.payBasis,
            rateCents: worker.rateCents,
            grossCents,
          },
        ])
        const wages = [
          {
            description: `Salary · ${worker.name} · ${periodName(period)}`,
            netCents: grossCents,
          },
        ]
        await settleRun(tx, ctx, { ...run, ...created }, project, wages, change)
        return created
      })
    }
  }
}

type Line = Awaited<ReturnType<typeof linesForPayRun>>[number]

/** A stored line without the ids that `replacePayRunLines` sets itself. */
const toLineValues = ({
  id: _,
  organizationId: __,
  payRunId: ___,
  ...line
}: Line) => line

/** Writes the wages as a paid expense on the run's budget line, then closes the run. */
async function settleRun(
  tx: DatabaseExecutor,
  ctx: ResolvedWorkspaceContext,
  run: { id: string; projectId: string; budgetItemId: string },
  project: { currency: string },
  wages: { description: string; netCents: number }[],
  payment: Pick<
    Extract<MobilePayrollChange, { action: "pay" }>,
    "method" | "paymentDate" | "reference" | "idempotencyKey"
  >
) {
  const org = ctx.organizationId
  const { method, reference, idempotencyKey } = payment
  const due = wages.filter((w) => w.netCents > 0)
  const total = due.reduce((sum, w) => sum + w.netCents, 0)
  if (!total) validationError("There are no wages to pay on this run.")
  const paidAt = new Date(payment.paymentDate)
  const expense = await insertReceipt(tx, {
    id: crypto.randomUUID(),
    organizationId: org,
    projectId: run.projectId,
    supplierId: null,
    enteredBy: ctx.userId,
    expenseDate: paidAt,
    idempotencyKey,
    status: "paid",
  })
  if (!expense) throw new Error("Expense insert failed")
  for (const { description, netCents } of due)
    await insertReceiptLine(tx, {
      id: crypto.randomUUID(),
      organizationId: org,
      expenseId: expense.id,
      budgetItemId: run.budgetItemId,
      itemDescription: description,
      quantity: 1,
      unitRateCents: netCents,
      amountCents: netCents,
    })
  await insertReceiptPayment(tx, {
    id: crypto.randomUUID(),
    organizationId: org,
    expenseId: expense.id,
    supplierId: null,
    amountCents: total,
    currency: project.currency,
    paymentDate: paidAt,
    method,
    reference,
    idempotencyKey,
  })
  await updatePayRun(tx, org, run.id, {
    status: "paid",
    expenseId: expense.id,
    method,
    reference: reference ?? null,
    paidAt,
    paidBy: ctx.userId,
  })
  await appendAuditEvent(tx, {
    organizationId: org,
    actorId: ctx.userId,
    action: "payroll.pay",
    entityType: "pay_run",
    entityId: run.id,
    changes: { totalCents: total, method },
  })
}
