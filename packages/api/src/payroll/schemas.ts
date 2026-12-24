import { z } from "zod"
import { boundedNameSchema, idSchema, maxMoneyCents } from "../shared/schemas"

export const payBases = ["day", "week", "month", "task"] as const
export type PayBasis = (typeof payBases)[number]
const payBasisSchema = z.enum(payBases)
const methodSchema = z.enum(["cash", "mobile_money", "bank"])
const moneySchema = z
  .number()
  .min(0)
  .max(maxMoneyCents / 100)
  .multipleOf(0.01)

export const workerInputSchema = z.object({
  projectId: idSchema,
  name: boundedNameSchema,
  trade: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).nullable(),
  payBasis: payBasisSchema,
  rate: moneySchema.min(1),
  startDate: z.iso.date(),
})

export const mobilePayrollChangeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("worker"),
    id: idSchema.optional(),
    details: workerInputSchema,
  }),
  z.object({ action: z.literal("archiveWorker"), id: idSchema }),
  z.object({
    action: z.literal("attendance"),
    date: z.iso.date(),
    entries: z
      .array(
        z.object({
          workerId: idSchema,
          halfDays: z.number().int().min(0).max(2),
        })
      )
      .min(1)
      .max(500),
  }),
  z.object({
    action: z.literal("prepare"),
    projectId: idSchema,
    lineId: idSchema,
    weekStart: z.iso.date(),
  }),
  z.object({
    action: z.literal("advance"),
    payRunId: idSchema,
    workerId: idSchema,
    advance: moneySchema,
  }),
  z.object({
    action: z.literal("pay"),
    payRunId: idSchema,
    method: methodSchema,
    paymentDate: z.iso.date(),
    reference: z.string().trim().max(240).optional(),
    idempotencyKey: z.uuid(),
  }),
])
export type MobilePayrollChange = z.infer<typeof mobilePayrollChangeSchema>

export const mobilePayrollSchema = z.object({
  canPay: z.boolean(),
  workers: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      name: z.string(),
      trade: z.string(),
      phone: z.string().nullable(),
      payBasis: payBasisSchema,
      rate: z.number(),
      startDate: z.string(),
      archived: z.boolean(),
    })
  ),
  attendance: z.array(
    z.object({ workerId: z.string(), date: z.string(), halfDays: z.number() })
  ),
  payRuns: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      lineId: z.string(),
      periodStart: z.string(),
      periodEnd: z.string(),
      status: z.enum(["draft", "paid"]),
      expenseId: z.string().nullable(),
      method: z.string().nullable(),
      reference: z.string().nullable(),
      paidAt: z.string().nullable(),
      paidBy: z.string().nullable(),
      lines: z.array(
        z.object({
          workerId: z.string(),
          halfDays: z.number(),
          payBasis: payBasisSchema,
          rate: z.number(),
          gross: z.number(),
          advance: z.number(),
        })
      ),
    })
  ),
})
export type MobilePayroll = z.infer<typeof mobilePayrollSchema>

/** Monday of the week that holds `isoDate`, as YYYY-MM-DD. */
export function weekStartOf(isoDate: string) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * One week's gross pay in cents. Day and task rates multiply the units logged;
 * weekly and monthly staff earn their fixed share for any week they worked.
 */
export function weeklyGrossCents(
  payBasis: PayBasis,
  rateCents: number,
  halfDays: number
) {
  if (halfDays <= 0) return 0
  if (payBasis === "week") return rateCents
  if (payBasis === "month") return Math.round((rateCents * 12) / 52)
  return Math.round((rateCents * halfDays) / 2)
}

/**
 * Half days still owed for a week once other paid runs are taken off, so a
 * worker who changed project mid-week is never paid twice. Weekly and monthly
 * staff earn one fixed share, so any paid run settles their week.
 */
export function unpaidHalfDays(
  payBasis: PayBasis,
  halfDays: number,
  paidHalfDays: number
) {
  if (!paidHalfDays) return halfDays
  if (payBasis === "week" || payBasis === "month") return 0
  return Math.max(0, halfDays - paidHalfDays)
}
