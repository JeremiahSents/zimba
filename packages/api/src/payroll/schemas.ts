import { z } from "zod"
import { boundedNameSchema, idSchema, maxMoneyCents } from "../shared/schemas"

export const payBases = ["day", "week", "month", "task"] as const
export type PayBasis = (typeof payBases)[number]
const payBasisSchema = z.enum(payBases)
const periodTypeSchema = z.enum(["weekly", "monthly"])
export type PeriodType = z.infer<typeof periodTypeSchema>
const methodSchema = z.enum(["cash", "mobile_money", "bank"])
const moneySchema = z
  .number()
  .min(0)
  .max(maxMoneyCents / 100)
  .multipleOf(0.01)

export const workerInputSchema = z.object({
  projectId: idSchema,
  budgetItemId: idSchema.nullable().default(null),
  name: boundedNameSchema,
  trade: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).nullable(),
  payBasis: payBasisSchema,
  rate: moneySchema.min(1),
  startDate: z.iso.date(),
})

const paymentFields = {
  method: methodSchema,
  paymentDate: z.iso.date(),
  reference: z.string().trim().max(240).optional(),
  idempotencyKey: z.uuid(),
}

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
    periodType: periodTypeSchema,
    /** Any day in the week or month; the server finds where it starts and ends. */
    periodStart: z.iso.date(),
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
    ...paymentFields,
  }),
  /** Pays a monthly worker for a month without any days logged. */
  z.object({
    action: z.literal("paySalary"),
    workerId: idSchema,
    lineId: idSchema,
    /** Any day in the month. */
    month: z.iso.date(),
    amount: moneySchema.positive(),
    ...paymentFields,
  }),
])
export type MobilePayrollChange = z.infer<typeof mobilePayrollChangeSchema>

export const mobilePayrollSchema = z.object({
  canPay: z.boolean(),
  /** The first day `attendance` covers. */
  since: z.string(),
  workers: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      budgetItemId: z.string().nullable(),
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
      /** The worker, when this is a salary paid without logged days. */
      salaryWorkerId: z.string().nullable(),
      periodType: periodTypeSchema,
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
export type PayrollWorker = MobilePayroll["workers"][number]
export type PayrollRun = MobilePayroll["payRuns"][number]
export type PayPeriod = Pick<
  PayrollRun,
  "periodType" | "periodStart" | "periodEnd"
>

export const payRunPdfInputSchema = z.object({ payRunId: idSchema })
export const payslipPdfInputSchema = payRunPdfInputSchema.extend({
  workerId: idSchema,
})
