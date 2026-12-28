import { sql } from "drizzle-orm"
import {
  bigint,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core"

import { user } from "../auth/schema"
import { organization } from "../organizations/schema"

/** What an organization pays Zimba. No row means it is not billed. */
export const subscription = pgTable(
  "subscription",
  {
    organizationId: varchar("organization_id")
      .primaryKey()
      .references(() => organization.id, { onDelete: "cascade" }),
    pricingModel: varchar("pricing_model").notNull(),
    /** The whole fee for "flat", or the fee per project for "per_project". */
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    currency: varchar("currency").notNull().default("UGX"),
    billingInterval: varchar("billing_interval").notNull(),
    nextBillingDate: date("next_billing_date", { mode: "string" }).notNull(),
    /** Kept apart from the date so a plan billed on the 31st survives February. */
    billingDay: integer("billing_day").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("subscription_next_billing_idx").on(table.nextBillingDate)]
)

/** One bill for one finished period. Prices are copied so later edits cannot change it. */
export const subscriptionInvoice = pgTable(
  "subscription_invoice",
  {
    id: varchar("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Nullable so deleting an organization keeps the record of what it paid. */
    organizationId: varchar("organization_id").references(
      () => organization.id,
      { onDelete: "set null" }
    ),
    organizationName: varchar("organization_name").notNull(),
    pricingModel: varchar("pricing_model").notNull(),
    unitAmountCents: bigint("unit_amount_cents", { mode: "number" }).notNull(),
    projectCount: integer("project_count"),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    currency: varchar("currency").notNull(),
    periodStart: date("period_start", { mode: "string" }).notNull(),
    /** Exclusive: the billing date itself belongs to the next period. */
    periodEnd: date("period_end", { mode: "string" }).notNull(),
    /** The workspace locks from this day while the invoice is open. */
    dueDate: date("due_date", { mode: "string" }).notNull(),
    status: varchar("status").notNull().default("open"),
    paidAt: timestamp("paid_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("subscription_invoice_org_period_unique").on(
      table.organizationId,
      table.periodEnd
    ),
    index("subscription_invoice_status_due_idx").on(
      table.status,
      table.dueDate
    ),
  ]
)

/** Every attempt to pay an invoice, by mobile money or recorded by hand. */
export const subscriptionPayment = pgTable(
  "subscription_payment",
  {
    id: varchar("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    invoiceId: varchar("invoice_id")
      .notNull()
      .references(() => subscriptionInvoice.id, { onDelete: "restrict" }),
    method: varchar("method").notNull(),
    /** Sent to Collecto. The ZIMBA- prefix marks our money in the shared wallet. */
    reference: varchar("reference").notNull().unique(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    currency: varchar("currency").notNull(),
    phone: varchar("phone"),
    status: varchar("status").notNull(),
    providerTransactionId: varchar("provider_transaction_id"),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    settledAt: timestamp("settled_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    index("subscription_payment_invoice_idx").on(table.invoiceId),
    index("subscription_payment_status_idx").on(table.status),
    /** Two live prompts for one bill is how an owner pays twice. */
    uniqueIndex("subscription_payment_one_pending_unique")
      .on(table.invoiceId)
      .where(sql`${table.status} = 'pending'`),
  ]
)
