import type { SubscriptionPaymentDto } from "@workspace/api"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { StatusBadge } from "@/components/status-badge"
import { formatBillAmount } from "@/lib/billing-format"
import { formatCreatedDate } from "@/lib/format-currency"

const STATUS: Record<string, string> = {
  succeeded: "paid",
  unconfirmed: "unconfirmed",
}

export function SubscriptionPaymentsTable({
  payments,
  showOrganization = false,
}: {
  payments: SubscriptionPaymentDto[]
  showOrganization?: boolean
}) {
  if (payments.length === 0)
    return <p className="text-muted-foreground text-sm">No payments yet.</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          {showOrganization ? <TableHead>Organization</TableHead> : null}
          <TableHead>Method</TableHead>
          <TableHead>Reference</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell className="whitespace-nowrap">
              {formatCreatedDate(payment.settledAt ?? payment.createdAt)}
            </TableCell>
            {showOrganization ? (
              <TableCell>{payment.organizationName}</TableCell>
            ) : null}
            <TableCell>
              {payment.method === "collecto"
                ? "Mobile money"
                : "Recorded by hand"}
              {payment.phone ? (
                <span className="block text-muted-foreground text-xs">
                  +{payment.phone}
                </span>
              ) : null}
            </TableCell>
            <TableCell>
              <span className="font-mono text-xs">{payment.reference}</span>
              {payment.note ? (
                <span className="block text-muted-foreground text-xs">
                  {payment.note}
                </span>
              ) : null}
            </TableCell>
            <TableCell>
              <StatusBadge status={STATUS[payment.status] ?? payment.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">
              {formatBillAmount(payment.amountCents, payment.currency)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
