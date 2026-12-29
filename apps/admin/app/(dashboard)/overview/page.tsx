import {
  Building03Icon,
  FolderKanbanIcon,
  Invoice01Icon,
  MoneyBag02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  getPendingApplicationCountUseCase,
  getPendingTransferCountUseCase,
  readPlatformOverviewUseCase,
} from "@workspace/api"
import { buttonVariants } from "@workspace/ui/components/button"
import Link from "next/link"
import { SubscriptionPaymentsTable } from "@/components/billing/payments-table"
import { BreadcrumbSetter } from "@/components/breadcrumb-context"
import { AdminDashboardShell } from "@/components/dashboard-shell"
import { OverviewCharts } from "@/components/overview-charts"
import { StatCard } from "@/components/stat-card"
import { getSystemHealth } from "@/core/system/service"
import { formatCompactCurrency } from "@/lib/format-currency"

export default async function OverviewPage() {
  const [overview, applications, transfers, health] = await Promise.all([
    readPlatformOverviewUseCase(),
    getPendingApplicationCountUseCase(),
    getPendingTransferCountUseCase(),
    getSystemHealth(),
  ])
  const { stats, revenue, budgets, months, payments } = overview
  const [projectValue, ...otherCurrencies] = budgets
  const issues = health.filter((check) => check.status !== "operational").length

  // Only what is waiting on an admin; nothing shows when all is clear.
  const waiting = [
    { count: applications, noun: "application", href: "/applications" },
    { count: transfers, noun: "transfer", href: "/transfers" },
    { count: issues, noun: "system issue", href: "/system" },
  ].filter((item) => item.count > 0)

  return (
    <AdminDashboardShell
      boneName="admin-dashboard"
      title="Overview"
      description="How Zimba is doing: revenue, projects and the organizations behind them."
      action={
        <div className="flex flex-wrap gap-2">
          {waiting.map(({ count, noun, href }) => (
            <Link
              key={href}
              href={href}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {count} {noun}
              {count === 1 ? "" : "s"} to review
            </Link>
          ))}
        </div>
      }
    >
      <BreadcrumbSetter items={[{ label: "Overview" }]} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title="Total revenue"
          value={formatCompactCurrency(
            revenue.collectoCents + revenue.manualCents
          )}
          icon={<HugeiconsIcon icon={MoneyBag02Icon} strokeWidth={1.7} />}
          description={`${formatCompactCurrency(months.at(-1)?.revenueCents ?? 0)} this month`}
          series={months.map((month) => month.revenueCents)}
        />
        <StatCard
          title="Active projects"
          value={stats.activeProjects}
          icon={<HugeiconsIcon icon={FolderKanbanIcon} strokeWidth={1.7} />}
          description={`${stats.totalProjects} in total`}
          series={months.map((month) => month.projects)}
        />
        <StatCard
          title="Total project value"
          value={formatCompactCurrency(
            projectValue?.budgetCents ?? 0,
            projectValue?.currency
          )}
          icon={<HugeiconsIcon icon={Building03Icon} strokeWidth={1.7} />}
          description={
            otherCurrencies.length > 0
              ? `plus ${otherCurrencies.map((row) => formatCompactCurrency(row.budgetCents, row.currency)).join(", ")}`
              : "Budgets of all projects on Zimba"
          }
        />
        <StatCard
          title="Unpaid bills"
          value={formatCompactCurrency(revenue.outstandingCents)}
          icon={<HugeiconsIcon icon={Invoice01Icon} strokeWidth={1.7} />}
          description={`${revenue.outstandingCount} open ${revenue.outstandingCount === 1 ? "invoice" : "invoices"}`}
        />
      </div>
      <OverviewCharts months={months} />
      <SubscriptionPaymentsTable
        title="Latest payments"
        viewAllHref="/billing"
        pageSize={5}
        payments={payments}
        showOrganization
      />
    </AdminDashboardShell>
  )
}
