import { db } from "@workspace/db"
import { appendAuditEvent } from "@workspace/db/audit"
import type { DatabaseExecutor } from "@workspace/db/executor"
import {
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
  periodTypeOf,
  unpaidHalfDays,
  weekStartOf,
} from "./periods"
import {
  type MobilePayroll,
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
  return rows.map((row) => ({
    ...row,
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
          lines.map(({ id: _, organizationId: __, payRunId: ___, ...l }) =>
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
        const lines = await linesForPayRun(tx, org, run.id)
        const workers = new Map(
          (await listWorkers(tx, org)).map((w) => [w.id, w.name])
        )
        const net = lines
          .map((l) => ({ ...l, netCents: l.grossCents - l.advanceCents }))
          .filter((l) => l.netCents > 0)
        const total = net.reduce((sum, l) => sum + l.netCents, 0)
        if (!total) validationError("There are no wages to pay on this run.")
        const paidAt = new Date(change.paymentDate)
        const expense = await insertReceipt(tx, {
          id: crypto.randomUUID(),
          organizationId: org,
          projectId: run.projectId,
          supplierId: null,
          enteredBy: ctx.userId,
          expenseDate: paidAt,
          idempotencyKey: change.idempotencyKey,
          status: "paid",
        })
        if (!expense) throw new Error("Expense insert failed")
        for (const l of net)
          await insertReceiptLine(tx, {
            id: crypto.randomUUID(),
            organizationId: org,
            expenseId: expense.id,
            budgetItemId: run.budgetItemId,
            itemDescription: `Wages · ${workers.get(l.workerId) ?? "Worker"} · ${run.periodStart} to ${run.periodEnd}`,
            quantity: 1,
            unitRateCents: l.netCents,
            amountCents: l.netCents,
          })
        await insertReceiptPayment(tx, {
          id: crypto.randomUUID(),
          organizationId: org,
          expenseId: expense.id,
          supplierId: null,
          amountCents: total,
          currency: project.currency,
          paymentDate: paidAt,
          method: change.method,
          reference: change.reference,
          idempotencyKey: change.idempotencyKey,
        })
        await updatePayRun(tx, org, run.id, {
          status: "paid",
          expenseId: expense.id,
          method: change.method,
          reference: change.reference ?? null,
          paidAt,
          paidBy: ctx.userId,
        })
        await appendAuditEvent(tx, {
          organizationId: org,
          actorId: ctx.userId,
          action: "payroll.pay",
          entityType: "pay_run",
          entityId: run.id,
          changes: { totalCents: total, method: change.method },
        })
        return { id: run.id }
      })
    }
  }
}
