import { readBillingOverviewUseCase } from "@workspace/api"
import { SubscriptionPaymentsTable } from "@/components/billing/payments-table"
import { PlansTable } from "@/components/billing/plans-table"
import { BreadcrumbSetter } from "@/components/breadcrumb-context"
import { AdminDashboardShell } from "@/components/dashboard-shell"
import { StatCard } from "@/components/stat-card"
import { formatBillAmount } from "@/lib/billing-format"

export default async function BillingPage() {
  const { totals, organizations, payments } = await readBillingOverviewUseCase()

  return (
    <>
      <BreadcrumbSetter items={[{ label: "Billing" }]} />
      <AdminDashboardShell
        title="Billing"
        description="What organizations pay for Zimba, and how much has come in."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Zimba in Collecto"
            value={formatBillAmount(totals.collectoCents)}
            description="All time, before Collecto fees. The rest of the wallet is Coinz’s."
          />
          <StatCard
            title="Collected this month"
            value={formatBillAmount(totals.collectoSinceCents)}
            description="Through Collecto"
          />
          <StatCard
            title="Recorded by hand"
            value={formatBillAmount(totals.manualCents)}
            description="Cash and bank, not in Collecto"
          />
          <StatCard
            title="Unpaid"
            value={formatBillAmount(totals.outstandingCents)}
            description={`${totals.outstandingCount} open ${totals.outstandingCount === 1 ? "invoice" : "invoices"}`}
          />
        </div>
        <PlansTable organizations={organizations} />
        <SubscriptionPaymentsTable
          title="Latest payments"
          payments={payments}
          showOrganization
        />
      </AdminDashboardShell>
    </>
  )
}
