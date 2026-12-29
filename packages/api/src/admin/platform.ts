import { db } from "@workspace/db"
import { listCollectedByMonth } from "@workspace/db/billing"
import {
  countOrganizationsByMonth,
  countProjectsByMonth,
  listPlatformPayments as readPlatformPayments,
  listPlatformProjects as readPlatformProjects,
  listPlatformReceipts as readPlatformReceipts,
  readPlatformStats,
  listPlatformSuppliers as readPlatformSuppliers,
  sumProjectBudgets,
} from "@workspace/db/platform"
import { readBillingOverviewUseCase } from "../billing/admin"
import { recentMonths, startOfBillingDay } from "../billing/dates"

export type PlatformMonth = {
  /** YYYY-MM */
  month: string
  revenueCents: number
  projects: number
  organizations: number
}

/** The business at a glance: revenue, projects and organizations by month. */
export async function readPlatformOverviewUseCase(now = new Date()) {
  const months = recentMonths(12, now)
  const since = startOfBillingDay(`${months[0]}-01`)
  const [stats, budgets, billing, revenue, projects, organizations] =
    await Promise.all([
      readPlatformStats(db),
      sumProjectBudgets(db),
      readBillingOverviewUseCase(),
      listCollectedByMonth(db, since),
      countProjectsByMonth(db, since),
      countOrganizationsByMonth(db, since),
    ])
  const find = <Row extends { month: string }>(rows: Row[], month: string) =>
    rows.find((row) => row.month === month)

  return {
    stats,
    budgets,
    revenue: billing.totals,
    payments: billing.payments,
    months: months.map(
      (month): PlatformMonth => ({
        month,
        revenueCents: find(revenue, month)?.amountCents ?? 0,
        projects: find(projects, month)?.count ?? 0,
        organizations: find(organizations, month)?.count ?? 0,
      })
    ),
  }
}

export function listPlatformSuppliersUseCase() {
  return readPlatformSuppliers(db)
}

export async function listPlatformReceiptsUseCase() {
  const rows = await readPlatformReceipts(db)

  return rows.map((row) => ({
    ...row,
    projectName: row.projectName ?? "None",
    supplierName: row.supplierName ?? "None",
  }))
}

export async function listPlatformPaymentsUseCase() {
  const rows = await readPlatformPayments(db)

  return rows.map((row) => ({
    ...row,
    supplierName: row.supplierName ?? "None",
  }))
}

export function listPlatformProjectsUseCase() {
  return readPlatformProjects(db)
}
