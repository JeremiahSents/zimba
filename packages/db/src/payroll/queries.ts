import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm"
import type { DatabaseExecutor } from "../shared/executor"
import { attendance, payRun, payRunLine, worker } from "./schema"

export function listWorkers(db: DatabaseExecutor, organizationId: string) {
  return db
    .select()
    .from(worker)
    .where(eq(worker.organizationId, organizationId))
    .orderBy(asc(worker.name))
}

export function findWorker(
  db: DatabaseExecutor,
  organizationId: string,
  id: string
) {
  return db
    .select()
    .from(worker)
    .where(and(eq(worker.organizationId, organizationId), eq(worker.id, id)))
    .limit(1)
}

export function insertWorker(
  db: DatabaseExecutor,
  values: typeof worker.$inferInsert
) {
  return db.insert(worker).values(values).returning({ id: worker.id })
}

export function updateWorker(
  db: DatabaseExecutor,
  organizationId: string,
  id: string,
  values: Partial<typeof worker.$inferInsert>
) {
  return db
    .update(worker)
    .set(values)
    .where(and(eq(worker.organizationId, organizationId), eq(worker.id, id)))
    .returning({ id: worker.id })
}

export function listActiveWorkersForProject(
  db: DatabaseExecutor,
  organizationId: string,
  projectId: string
) {
  return db
    .select()
    .from(worker)
    .where(
      and(
        eq(worker.organizationId, organizationId),
        eq(worker.projectId, projectId),
        isNull(worker.archivedAt)
      )
    )
}

export function listAttendanceSince(
  db: DatabaseExecutor,
  organizationId: string,
  since: string
) {
  return db
    .select()
    .from(attendance)
    .where(
      and(
        eq(attendance.organizationId, organizationId),
        gte(attendance.date, since)
      )
    )
}

export function listAttendanceBetween(
  db: DatabaseExecutor,
  organizationId: string,
  workerIds: string[],
  from: string,
  to: string
) {
  if (!workerIds.length) return Promise.resolve([])
  return db
    .select()
    .from(attendance)
    .where(
      and(
        eq(attendance.organizationId, organizationId),
        inArray(attendance.workerId, workerIds),
        gte(attendance.date, from),
        lte(attendance.date, to)
      )
    )
}

export function upsertAttendance(
  db: DatabaseExecutor,
  rows: (typeof attendance.$inferInsert)[]
) {
  return db
    .insert(attendance)
    .values(rows)
    .onConflictDoUpdate({
      target: [attendance.workerId, attendance.date],
      set: {
        halfDays: sql`excluded.half_days`,
        recordedBy: sql`excluded.recorded_by`,
      },
    })
}

export function listPayRuns(db: DatabaseExecutor, organizationId: string) {
  return db
    .select()
    .from(payRun)
    .where(eq(payRun.organizationId, organizationId))
    .orderBy(desc(payRun.periodStart))
}

export function listPayRunLines(db: DatabaseExecutor, organizationId: string) {
  return db
    .select()
    .from(payRunLine)
    .where(eq(payRunLine.organizationId, organizationId))
}

/** Wages already paid to each worker, on any project, by runs that touch these dates. */
export function listPaidHalfDays(
  db: DatabaseExecutor,
  organizationId: string,
  from: string,
  to: string
) {
  return db
    .select({
      workerId: payRunLine.workerId,
      halfDays: payRunLine.halfDays,
      projectId: payRun.projectId,
      salaryWorkerId: payRun.salaryWorkerId,
      periodType: payRun.periodType,
      periodStart: payRun.periodStart,
      periodEnd: payRun.periodEnd,
    })
    .from(payRunLine)
    .innerJoin(payRun, eq(payRun.id, payRunLine.payRunId))
    .where(
      and(
        eq(payRun.organizationId, organizationId),
        eq(payRun.status, "paid"),
        lte(payRun.periodStart, to),
        gte(payRun.periodEnd, from)
      )
    )
}

/** Locks the run so two people cannot pay it at once. */
export function lockPayRun(
  db: DatabaseExecutor,
  organizationId: string,
  id: string
) {
  return db
    .select()
    .from(payRun)
    .where(and(eq(payRun.organizationId, organizationId), eq(payRun.id, id)))
    .for("update")
    .limit(1)
}

/** The run built from a project's logged days, never a salary payment. */
export function findPayRunForPeriod(
  db: DatabaseExecutor,
  organizationId: string,
  projectId: string,
  periodType: string,
  periodStart: string
) {
  return db
    .select()
    .from(payRun)
    .where(
      and(
        eq(payRun.organizationId, organizationId),
        eq(payRun.projectId, projectId),
        eq(payRun.periodType, periodType),
        eq(payRun.periodStart, periodStart),
        isNull(payRun.salaryWorkerId)
      )
    )
    .limit(1)
}

export function findPayRunByExpense(
  db: DatabaseExecutor,
  organizationId: string,
  expenseId: string
) {
  return db
    .select({ id: payRun.id })
    .from(payRun)
    .where(
      and(
        eq(payRun.organizationId, organizationId),
        eq(payRun.expenseId, expenseId)
      )
    )
    .limit(1)
}

export function insertPayRun(
  db: DatabaseExecutor,
  values: typeof payRun.$inferInsert
) {
  return db.insert(payRun).values(values).returning({ id: payRun.id })
}

export function updatePayRun(
  db: DatabaseExecutor,
  organizationId: string,
  id: string,
  values: Partial<typeof payRun.$inferInsert>
) {
  return db
    .update(payRun)
    .set(values)
    .where(and(eq(payRun.organizationId, organizationId), eq(payRun.id, id)))
}

export function linesForPayRun(
  db: DatabaseExecutor,
  organizationId: string,
  payRunId: string
) {
  return db
    .select()
    .from(payRunLine)
    .where(
      and(
        eq(payRunLine.organizationId, organizationId),
        eq(payRunLine.payRunId, payRunId)
      )
    )
}

export async function replacePayRunLines(
  db: DatabaseExecutor,
  organizationId: string,
  payRunId: string,
  rows: Omit<typeof payRunLine.$inferInsert, "organizationId" | "payRunId">[]
) {
  await db
    .delete(payRunLine)
    .where(
      and(
        eq(payRunLine.organizationId, organizationId),
        eq(payRunLine.payRunId, payRunId)
      )
    )
  if (rows.length)
    await db
      .insert(payRunLine)
      .values(rows.map((row) => ({ ...row, organizationId, payRunId })))
}
