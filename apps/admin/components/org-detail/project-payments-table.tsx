"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { AdminProjectPaymentDto } from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { useRouter } from "next/navigation"
import { type ReactNode, useMemo } from "react"
import { formatCompactCurrency } from "@/lib/format-currency"
import { toLabel } from "@/lib/to-label"

function formatShortDate(dateInput: Date | string) {
  return new Date(dateInput).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const FILTERS: DataTableFilter[] = [
  { columnId: "method", allLabel: "All methods", formatOption: toLabel },
  timeFilter("date"),
]

export function ProjectPaymentsTable({
  payments,
  organizationId,
  title,
}: {
  payments: AdminProjectPaymentDto[]
  organizationId: string
  title?: ReactNode
}) {
  const router = useRouter()

  const columns = useMemo<ColumnDef<AdminProjectPaymentDto>[]>(
    () => [
      {
        accessorKey: "supplierName",
        header: "Supplier",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ?? "—"
        },
      },
      {
        accessorKey: "amountCents",
        header: "Amount",
        cell: ({ row }) =>
          formatCompactCurrency(
            row.original.amountCents,
            row.original.currency
          ),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
      {
        accessorKey: "method",
        header: "Method",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ? <span className="capitalize">{value}</span> : "—"
        },
      },
      {
        accessorKey: "reference",
        header: "Reference",
        cell: ({ getValue }) => getValue<string | null>() ?? "—",
      },
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date",
        accessorFn: (row) => row.paymentDate ?? row.createdAt,
        cell: ({ getValue }) => formatShortDate(getValue<Date>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
    ],
    []
  )

  const table = useDataTable({ data: payments, columns })

  return (
    <DataTable
      table={table}
      title={title}
      onRowClick={(row) =>
        router.push(
          `/organizations/${organizationId}/payments/${row.original.id}`
        )
      }
      searchPlaceholder="Search payments..."
      filters={FILTERS}
      emptyMessage="No payments recorded yet."
    />
  )
}
