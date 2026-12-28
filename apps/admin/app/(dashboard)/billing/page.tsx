import { readBillingOverviewUseCase } from "@workspace/api"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import Link from "next/link"
import { SubscriptionPaymentsTable } from "@/components/billing/payments-table"
import { BreadcrumbSetter } from "@/components/breadcrumb-context"
import { AdminDashboardShell } from "@/components/dashboard-shell"
import { StatCard } from "@/components/stat-card"
import {
  describePlan,
  formatBillAmount,
  formatBillingDay,
} from "@/lib/billing-format"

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
        <Card>
          <CardHeader>
            <CardTitle>Plans</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Next bill</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizations.map((org) => (
                  <TableRow key={org.organizationId}>
                    <TableCell>
                      <Link
                        href={`/organizations/${org.organizationId}?tab=billing`}
                        className="font-medium hover:underline"
                      >
                        {org.organizationName}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {org.pricingModel &&
                      org.amountCents !== null &&
                      org.currency &&
                      org.billingInterval ? (
                        describePlan({
                          pricingModel: org.pricingModel,
                          amountCents: org.amountCents,
                          currency: org.currency,
                          billingInterval: org.billingInterval,
                        })
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">
                          No plan, not billed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {org.nextBillingDate
                        ? formatBillingDay(org.nextBillingDate)
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Latest payments</CardTitle>
          </CardHeader>
          <CardContent>
            <SubscriptionPaymentsTable payments={payments} showOrganization />
          </CardContent>
        </Card>
      </AdminDashboardShell>
    </>
  )
}
