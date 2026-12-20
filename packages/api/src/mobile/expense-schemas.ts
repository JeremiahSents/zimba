import { z } from "zod"
import { currencyCodeSchema, idSchema, maxMoneyCents } from "../shared/schemas"
import { supplierFormSchema } from "../suppliers/schemas"

export const mobileItemSchema = z.object({
  itemDescription: z.string().trim().min(1).max(2000),
  quantity: z.number().int().positive().max(1_000_000),
  unitRateCents: z.number().int().positive().max(maxMoneyCents),
})
const method = z.enum(["cash", "mobile_money", "bank"])
const dates = { date: z.iso.date(), dueDate: z.iso.date().optional() }
export const mobileExpenseChangeSchema = z
  .discriminatedUnion("action", [
    z.object({
      action: z.literal("settle"),
      entries: z
        .array(
          z.object({
            receiptId: idSchema,
            supplierId: idSchema,
            idempotencyKey: z.uuid(),
            currency: currencyCodeSchema,
            amountCents: z.number().int().positive().max(maxMoneyCents),
          })
        )
        .min(1)
        .max(100),
      method,
      paymentDate: z.iso.date(),
      reference: z.string().trim().max(240).optional(),
      voucher: z.boolean(),
    }),
    z.object({
      action: z.literal("supplier"),
      id: idSchema.optional(),
      details: supplierFormSchema.pick({
        name: true,
        phone: true,
        email: true,
        category: true,
        contactName: true,
      }),
    }),
    z.object({
      action: z.literal("assign"),
      supplierId: idSchema,
      projectId: idSchema,
      lineIds: z.array(idSchema).max(200),
    }),
    z.object({ action: z.literal("dates"), id: idSchema, ...dates }),
    z.object({
      action: z.literal("expense"),
      projectId: idSchema,
      lineId: idSchema,
      supplierId: idSchema,
      items: z.array(mobileItemSchema).min(1).max(200),
      method: method.optional(),
      receiptFileId: idSchema.optional(),
      idempotencyKey: z.uuid(),
      ...dates,
    }),
    z.object({
      action: z.literal("payment"),
      supplierId: idSchema,
      receiptId: idSchema,
      amountCents: z.number().int().positive().max(maxMoneyCents),
      currency: currencyCodeSchema,
      method,
      paymentDate: z.iso.date(),
      reference: z.string().trim().max(240).optional(),
      voucher: z.boolean(),
      idempotencyKey: z.uuid(),
    }),
  ])
  .refine((v) => !("dueDate" in v) || !v.dueDate || v.dueDate >= v.date, {
    message: "Due date cannot precede the receipt.",
  })
  .refine(
    (v) =>
      v.action !== "expense" ||
      v.items.reduce((s, l) => s + l.quantity * l.unitRateCents, 0) <=
        maxMoneyCents,
    { message: "Check the receipt total." }
  )
export type MobileExpenseChange = z.infer<typeof mobileExpenseChangeSchema>
export type MobileItem = z.infer<typeof mobileItemSchema>
