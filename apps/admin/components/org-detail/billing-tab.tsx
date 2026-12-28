import type { OrganizationBillingDto } from "@workspace/api"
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
import { InvoiceActions } from "@/components/billing/invoice-actions"
import { SubscriptionPaymentsTable } from "@/components/billing/payments-table"
import { PlanForm } from "@/components/billing/plan-form"
import { StatusBadge } from "@/components/status-badge"
import { formatBillAmount, formatBillingDay } from "@/lib/billing-format"

export function OrgDetailBillingTab({
  organizationId,
  billing,
  canManage,
}: {
  organizationId: string
  billing: OrganizationBillingDto
  canManage: boolean
}) {
  const { plan, next, invoices, payments, today } = billing
  return (
    <div className="mt-4 flex flex-col gap-4">
      <PlanForm
        organizationId={organizationId}
        plan={plan}
        canManage={canManage}
        today={today}
      />
      {plan && next ? (
        <p className="text-muted-foreground text-sm">
          Next bill on {formatBillingDay(plan.nextBillingDate)}, for the period
          from {formatBillingDay(next.periodStart)}:{" "}
          <span className="font-medium text-foreground">
            {formatBillAmount(next.amountCents, plan.currency)}
          </span>
          {next.projectCount === null
            ? ""
            : ` so far, for ${next.projectCount} ${next.projectCount === 1 ? "project" : "projects"}`}
          .
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-muted-foreground text-sm">No invoices yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Projects</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  {canManage ? (
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatBillingDay(invoice.periodStart)} to{" "}
                      {formatBillingDay(invoice.periodEnd)}
                    </TableCell>
                    <TableCell>{invoice.projectCount ?? "Flat fee"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatBillingDay(invoice.dueDate)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={invoiceStatus(invoice, today)} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatBillAmount(invoice.amountCents, invoice.currency)}
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        {invoice.status === "open" ? (
                          <InvoiceActions invoice={invoice} />
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <SubscriptionPaymentsTable payments={payments} />
        </CardContent>
      </Card>
    </div>
  )
}

function invoiceStatus(
  invoice: OrganizationBillingDto["invoices"][number],
  today: string
) {
  if (invoice.status === "paid") return "paid"
  if (invoice.status === "void") return "cancelled"
  return invoice.dueDate <= today ? "locked" : "unpaid"
}
