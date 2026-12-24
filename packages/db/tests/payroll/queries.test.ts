import { drizzle } from "drizzle-orm/node-postgres"
import { expect, it } from "vitest"
import { upsertAttendance } from "../../src/payroll/queries"
import type { DatabaseExecutor } from "../../src/shared/executor"

it("saves the corrected mark when a day is logged again", () => {
  const db = drizzle.mock() as unknown as DatabaseExecutor
  const { sql } = upsertAttendance(db, [
    { organizationId: "o", workerId: "w", date: "2026-12-21", halfDays: 1 },
  ]).toSQL()
  expect(sql).toContain('"half_days" = excluded.half_days')
  expect(sql).toContain('"recorded_by" = excluded.recorded_by')
})
