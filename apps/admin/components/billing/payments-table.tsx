"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { SubscriptionPaymentDto } from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { useMemo } from "react"
import { StatusBadge } from "@/components/status-badge"
import { ViewAllLink } from "@/components/view-all-link"
import { formatBillAmount } from "@/lib/billing-format"
import { formatCreatedDate } from "@/lib/format-currency"
import { toLabel } from "@/lib/to-label"

const STATUS: Record<string, string> = {
  succeeded: "paid",
  unconfirmed: "unconfirmed",
}

const FILTERS: DataTableFilter[] = [
  { columnId: "method", allLabel: "All methods" },
  { columnId: "status", allLabel: "All statuses", formatOption: toLabel },
  timeFilter("date"),
]

const ORGANIZATION: ColumnDef<SubscriptionPaymentDto> = {
  accessorKey: "organizationName",
  header: "Organization",
}

const COLUMNS: ColumnDef<SubscriptionPaymentDto>[] = [
  {
    id: "date",
    accessorFn: (payment) => payment.settledAt ?? payment.createdAt,
    header: "Date",
    filterFn: withinDays,
    cell: ({ getValue }) => formatCreatedDate(getValue<Date>()),
    meta: { cellClassName: "whitespace-nowrap" },
  },
  {
    id: "method",
    accessorFn: (payment) =>
      payment.method === "collecto" ? "Mobile money" : "Recorded by hand",
    header: "Method",
    cell: ({ row, getValue }) => (
      <>
        {getValue<string>()}
        {row.original.phone ? (
          <span className="block text-muted-foreground text-xs">
            +{row.original.phone}
          </span>
        ) : null}
      </>
    ),
  },
  {
    accessorKey: "reference",
    header: "Reference",
    cell: ({ row }) => (
      <>
        <span className="font-mono text-xs">{row.original.reference}</span>
        {row.original.note ? (
          <span
            title={row.original.note}
            className="ml-2 text-muted-foreground text-xs"
          >
            {row.original.note}
          </span>
        ) : null}
      </>
    ),
    meta: { truncate: true },
  },
  {
    id: "status",
    accessorFn: (payment) => STATUS[payment.status] ?? payment.status,
    header: "Status",
    cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
  },
  {
    accessorKey: "amountCents",
    header: "Amount",
    cell: ({ row }) =>
      formatBillAmount(row.original.amountCents, row.original.currency),
    meta: { align: "right", cellClassName: "whitespace-nowrap tabular-nums" },
  },
]

export function SubscriptionPaymentsTable({
  payments,
  title,
  viewAllHref,
  pageSize,
  showOrganization = false,
}: {
  payments: SubscriptionPaymentDto[]
  title: string
  viewAllHref?: string
  pageSize?: number
  showOrganization?: boolean
}) {
  const columns = useMemo(
    () => (showOrganization ? [ORGANIZATION, ...COLUMNS] : COLUMNS),
    [showOrganization]
  )
  const table = useDataTable({ data: payments, columns, pageSize })

  return (
    <DataTable
      table={table}
      title={title}
      action={viewAllHref ? <ViewAllLink href={viewAllHref} /> : null}
      searchPlaceholder="Search payments"
      filters={FILTERS}
      emptyMessage="No payments yet."
    />
  )
}
