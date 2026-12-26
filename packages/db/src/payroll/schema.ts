import { sql } from "drizzle-orm"
import {
  bigint,
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core"
import { user } from "../auth/schema"
import { organization } from "../organizations/schema"
import { budgetItem, project } from "../projects/schema"
import { expense } from "../receipts/schema"

/** Crew who are paid by the workspace but never sign in. */
export const worker = pgTable("worker", {
  id: varchar("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  projectId: varchar("project_id")
    .notNull()
    .references(() => project.id, { onDelete: "cascade" }),
  /** The line this worker's pay runs are charged to unless the run says otherwise. */
  budgetItemId: varchar("budget_item_id").references(() => budgetItem.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  trade: text("trade").notNull(),
  phone: text("phone"),
  /** day | week | month | task */
  payBasis: varchar("pay_basis").notNull(),
  rateCents: bigint("rate_cents", { mode: "number" }).notNull(),
  startDate: date("start_date").notNull(),
  archivedAt: timestamp("archived_at", { mode: "date" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})

/** One row per worker per day. `halfDays` is 0, 1 or 2 (absent, half, full). */
export const attendance = pgTable(
  "attendance",
  {
    id: varchar("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    workerId: varchar("worker_id")
      .notNull()
      .references(() => worker.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    halfDays: integer("half_days").notNull(),
    recordedBy: text("recorded_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [uniqueIndex("attendance_worker_date_idx").on(t.workerId, t.date)]
)

/** A week or month of wages for one project. Paying it writes an expense on its budget line. */
export const payRun = pgTable(
  "pay_run",
  {
    id: varchar("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: varchar("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    budgetItemId: varchar("budget_item_id")
      .notNull()
      .references(() => budgetItem.id, { onDelete: "restrict" }),
    /** Set when the run is one worker's salary, paid without logged days. */
    salaryWorkerId: varchar("salary_worker_id").references(() => worker.id, {
      onDelete: "cascade",
    }),
    /** weekly | monthly */
    periodType: varchar("period_type").notNull().default("weekly"),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    /** draft | paid */
    status: varchar("status").notNull().default("draft"),
    expenseId: varchar("expense_id").references(() => expense.id, {
      onDelete: "set null",
    }),
    method: varchar("method"),
    reference: text("reference"),
    paidAt: timestamp("paid_at", { mode: "date" }),
    paidBy: text("paid_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("pay_run_project_period_idx")
      .on(t.projectId, t.periodType, t.periodStart)
      .where(sql`${t.salaryWorkerId} is null`),
  ]
)

export const payRunLine = pgTable("pay_run_line", {
  id: varchar("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  organizationId: varchar("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  payRunId: varchar("pay_run_id")
    .notNull()
    .references(() => payRun.id, { onDelete: "cascade" }),
  workerId: varchar("worker_id")
    .notNull()
    .references(() => worker.id, { onDelete: "restrict" }),
  halfDays: integer("half_days").notNull(),
  payBasis: varchar("pay_basis").notNull(),
  rateCents: bigint("rate_cents", { mode: "number" }).notNull(),
  grossCents: bigint("gross_cents", { mode: "number" }).notNull(),
  advanceCents: bigint("advance_cents", { mode: "number" })
    .notNull()
    .default(0),
})
