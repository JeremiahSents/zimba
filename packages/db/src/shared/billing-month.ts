import { type AnyColumn, type SQL, sql } from "drizzle-orm"

/** The YYYY-MM a stored UTC time falls in, on the Kampala calendar (UTC+3). */
export function billingMonth(column: AnyColumn | SQL) {
  return sql<string>`to_char(${column} + interval '3 hours', 'YYYY-MM')`
}
