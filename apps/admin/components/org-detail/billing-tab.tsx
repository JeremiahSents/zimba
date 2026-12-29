import type { OrganizationBillingDto } from "@workspace/api"
import { InvoicesTable } from "@/components/billing/invoices-table"
import { SubscriptionPaymentsTable } from "@/components/billing/payments-table"
import { PlanForm } from "@/components/billing/plan-form"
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
      <InvoicesTable invoices={invoices} today={today} canManage={canManage} />
      <SubscriptionPaymentsTable title="Payments" payments={payments} />
    </div>
  )
}
