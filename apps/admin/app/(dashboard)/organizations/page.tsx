import {
  Building03Icon,
  FolderKanbanIcon,
  Invoice01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { readOrganizationsOverviewUseCase } from "@workspace/api"
import { BreadcrumbSetter } from "@/components/breadcrumb-context"
import { AdminDashboardShell } from "@/components/dashboard-shell"
import { OrganizationCharts } from "@/components/organization-charts"
import { OrganizationsTable } from "@/components/organizations-table"
import { StatCard } from "@/components/stat-card"
import { formatChange } from "@/lib/format-change"
import { formatCompactCurrency } from "@/lib/format-currency"

export default async function OrganizationsPage() {
  const { organizations, totals, months } =
    await readOrganizationsOverviewUseCase()

  return (
    <>
      <BreadcrumbSetter items={[{ label: "Organizations" }]} />
      <AdminDashboardShell
        boneName="admin-organizations"
        title="Organizations"
        description="Who is busy, who has gone quiet, and who needs you."
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Spending recorded"
            value={formatCompactCurrency(totals.spentCents)}
            icon={<HugeiconsIcon icon={Invoice01Icon} strokeWidth={1.7} />}
            trend={formatChange(totals.change)}
            description="Last 30 days"
            series={months.map((month) => month.spentCents)}
          />
          <StatCard
            title="Active organizations"
            value={totals.active}
            icon={<HugeiconsIcon icon={Building03Icon} strokeWidth={1.7} />}
            description={`${totals.suspended} suspended`}
            series={months.map((month) => month.organizations)}
          />
          <StatCard
            title="Recorded an expense"
            value={totals.busy}
            icon={<HugeiconsIcon icon={UserGroupIcon} strokeWidth={1.7} />}
            description="Organizations, last 30 days"
          />
          <StatCard
            title="Projects"
            value={totals.projects}
            icon={<HugeiconsIcon icon={FolderKanbanIcon} strokeWidth={1.7} />}
            description={`${totals.onPlan} ${totals.onPlan === 1 ? "organization" : "organizations"} on a paid plan`}
            series={months.map((month) => month.projects)}
          />
        </div>
        <OrganizationCharts organizations={organizations} months={months} />
        <OrganizationsTable data={organizations} />
      </AdminDashboardShell>
    </>
  )
}
