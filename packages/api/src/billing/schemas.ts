import { z } from "zod"
import { idSchema } from "../shared/schemas"

export const pricingModelSchema = z.enum(["flat", "per_project"])
export const billingIntervalSchema = z.enum(["monthly", "quarterly", "yearly"])
export type PricingModel = z.infer<typeof pricingModelSchema>
export type BillingInterval = z.infer<typeof billingIntervalSchema>

export const subscriptionPlanSchema = z.object({
  organizationId: idSchema,
  pricingModel: pricingModelSchema,
  /** Whole shillings: mobile money cannot collect a fraction. */
  amount: z
    .number("Enter an amount.")
    .int("Enter a whole amount in UGX.")
    .positive("Enter an amount above zero.")
    .max(1_000_000_000, "Enter a smaller amount."),
  billingInterval: billingIntervalSchema,
  nextBillingDate: z.iso.date("Choose a billing date."),
})
export type SubscriptionPlanInput = z.infer<typeof subscriptionPlanSchema>

export const settlementMethodSchema = z.enum(["manual", "collecto"])
export const markInvoicePaidSchema = z.object({
  invoiceId: idSchema,
  method: settlementMethodSchema,
  note: z.string().trim().min(3, "Say how it was paid.").max(300),
})
export const extendInvoiceSchema = z.object({
  invoiceId: idSchema,
  dueDate: z.iso.date("Choose a date."),
})
export const voidInvoiceSchema = z.object({ invoiceId: idSchema })

/** Accepts 07…, 7…, 256… and +256…, and returns 256XXXXXXXXX for Collecto. */
export const mobileMoneyPhoneSchema = z
  .string()
  .transform((value) =>
    value.replace(/[\s()-]/g, "").replace(/^(?:\+?256|0)?(?=\d{9}$)/, "256")
  )
  .pipe(
    z
      .string()
      .regex(
        /^256(?:7\d|39|20)\d{7}$/,
        "Enter an MTN or Airtel number, such as 0772 123 456."
      )
  )
export const payInvoiceSchema = z.object({ phone: mobileMoneyPhoneSchema })
