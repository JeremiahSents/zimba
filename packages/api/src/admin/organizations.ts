import { db } from "@workspace/db"
import { listOrganizationsWithSubscription } from "@workspace/db/billing"
import {
  findOrganizationDetail,
  listOrganizationsWithActivity,
  readOrganizationStats,
  updateOrganizationStatus as updateOrganizationStatusInDb,
} from "@workspace/db/organizations"
import {
  countOrganizationsByMonth,
  countProjectsByMonth,
  sumSpendingByMonth,
} from "@workspace/db/platform"
import { recentMonths, startOfBillingDay } from "../billing/dates"
import { notFoundError } from "../shared/application-error"

const PERIOD_MS = 30 * 86_400_000

export type OrganizationOverview = {
  id: string
  name: string
  status: string
  onPlan: boolean
  userCount: number
  projectCount: number
  /** Recorded in the last 30 days. */
  spentCents: number
  /** Against the 30 days before: 0.5 is half as much again. Null without any. */
  change: number | null
  lastExpenseAt: Date | null
}

export type OrganizationMonth = {
  /** YYYY-MM */
  month: string
  spentCents: number
  projects: number
  organizations: number
}

function changeSince(current: number, previous: number) {
  return previous > 0 ? (current - previous) / previous : null
}

/** Who is busy, who has gone quiet, and how the last 12 months went. */
export async function readOrganizationsOverviewUseCase(now = new Date()) {
  const months = recentMonths(12, now)
  const firstMonth = startOfBillingDay(`${months[0]}-01`)
  const since = new Date(now.getTime() - PERIOD_MS)
  const [rows, plans, spending, newProjects, newOrganizations] =
    await Promise.all([
      listOrganizationsWithActivity(db, {
        since,
        previousSince: new Date(since.getTime() - PERIOD_MS),
      }),
      listOrganizationsWithSubscription(db),
      sumSpendingByMonth(db, firstMonth),
      countProjectsByMonth(db, firstMonth),
      countOrganizationsByMonth(db, firstMonth),
    ])
  const onPlan = new Set(
    plans.filter((row) => row.pricingModel).map((row) => row.organizationId)
  )
  const spentCents = sum(rows, (row) => row.spentCents)

  return {
    organizations: rows.map(
      (row): OrganizationOverview => ({
        id: row.id,
        name: row.name,
        status: row.status,
        onPlan: onPlan.has(row.id),
        userCount: row.userCount,
        projectCount: row.projectCount,
        spentCents: row.spentCents,
        change: changeSince(row.spentCents, row.previousSpentCents),
        lastExpenseAt: row.lastExpenseAt,
      })
    ),
    totals: {
      active: rows.filter((row) => row.status === "active").length,
      suspended: rows.filter((row) => row.status === "suspended").length,
      busy: rows.filter((row) => row.spentCents > 0).length,
      projects: sum(rows, (row) => row.projectCount),
      onPlan: onPlan.size,
      spentCents,
      change: changeSince(
        spentCents,
        sum(rows, (row) => row.previousSpentCents)
      ),
    },
    months: months.map(
      (month): OrganizationMonth => ({
        month,
        spentCents:
          spending.find((row) => row.month === month)?.amountCents ?? 0,
        projects: newProjects.find((row) => row.month === month)?.count ?? 0,
        organizations:
          newOrganizations.find((row) => row.month === month)?.count ?? 0,
      })
    ),
  }
}

function sum<Row>(rows: Row[], pick: (row: Row) => number) {
  return rows.reduce((total, row) => total + pick(row), 0)
}

export async function getOrganizationDetailUseCase(id: string) {
  const org = await findOrganizationDetail(db, id)
  if (!org) notFoundError("Organization not found.")
  return org
}

export function getOrganizationStatsUseCase(id: string) {
  return readOrganizationStats(db, id)
}

export function updateOrganizationStatusUseCase(id: string, status: string) {
  return updateOrganizationStatusInDb(db, id, status)
}
