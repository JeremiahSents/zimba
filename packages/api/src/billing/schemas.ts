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

/** What a locked workspace shows. Only owners are told what is owed. */
export const paywallSchema = z.object({
  canPay: z.boolean(),
  /** False when online payment is not set up on this deployment. */
  paysOnline: z.boolean(),
  totalCents: z.number(),
  currency: z.string(),
  /** Oldest first. The first one is the one a payment settles. */
  invoices: z.array(
    z.object({
      id: z.string(),
      amountCents: z.number(),
      projectCount: z.number().nullable(),
      unitAmountCents: z.number(),
      periodStart: z.string(),
      periodEnd: z.string(),
    })
  ),
  payment: z
    .object({
      status: z.enum(["pending", "unconfirmed", "failed", "succeeded"]),
      phone: z.string().nullable(),
      note: z.string().nullable(),
    })
    .nullable(),
})
export type PaywallDto = z.infer<typeof paywallSchema>

/** `paywall` is null once nothing is due and the workspace is open. */
export const mobileBillingSchema = z.object({
  userName: z.string(),
  organizationName: z.string(),
  paywall: paywallSchema.nullable(),
})
export type MobileBilling = z.infer<typeof mobileBillingSchema>
