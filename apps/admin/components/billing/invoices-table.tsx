"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { OrganizationBillingDto } from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  useDataTable,
} from "@workspace/ui/components/data-table"
import { useMemo } from "react"
import { InvoiceActions } from "@/components/billing/invoice-actions"
import { StatusBadge } from "@/components/status-badge"
import { formatBillAmount, formatBillingDay } from "@/lib/billing-format"
import { toLabel } from "@/lib/to-label"

type Invoice = OrganizationBillingDto["invoices"][number]

const FILTERS: DataTableFilter[] = [
  { columnId: "status", allLabel: "All statuses", formatOption: toLabel },
]

function invoiceStatus(invoice: Invoice, today: string) {
  if (invoice.status === "paid") return "paid"
  if (invoice.status === "void") return "cancelled"
  return invoice.dueDate <= today ? "locked" : "unpaid"
}

export function InvoicesTable({
  invoices,
  today,
  canManage,
}: {
  invoices: Invoice[]
  today: string
  canManage: boolean
}) {
  const columns = useMemo<ColumnDef<Invoice>[]>(() => {
    const base: ColumnDef<Invoice>[] = [
      {
        accessorKey: "periodStart",
        header: "Period",
        cell: ({ row }) =>
          `${formatBillingDay(row.original.periodStart)} to ${formatBillingDay(row.original.periodEnd)}`,
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        id: "projects",
        accessorFn: (invoice) => invoice.projectCount ?? "Flat fee",
        header: "Projects",
      },
      {
        accessorKey: "dueDate",
        header: "Due",
        cell: ({ row }) => formatBillingDay(row.original.dueDate),
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        id: "status",
        accessorFn: (invoice) => invoiceStatus(invoice, today),
        header: "Status",
        cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
      },
      {
        accessorKey: "amountCents",
        header: "Amount",
        cell: ({ row }) =>
          formatBillAmount(row.original.amountCents, row.original.currency),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
    ]
    if (!canManage) return base
    return [
      ...base,
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({ row }) =>
          row.original.status === "open" ? (
            <InvoiceActions invoice={row.original} />
          ) : null,
      },
    ]
  }, [canManage, today])
  const table = useDataTable({ data: invoices, columns })

  return (
    <DataTable
      table={table}
      title="Invoices"
      searchPlaceholder="Search invoices"
      filters={FILTERS}
      emptyMessage="No invoices yet."
    />
  )
}
