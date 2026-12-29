"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { AdminProjectReceiptDto } from "@workspace/api"
import { DataTable, useDataTable } from "@workspace/ui/components/data-table"
import { type ReactNode, useMemo } from "react"
import { StatusBadge } from "@/components/status-badge"
import { formatCompactCurrency } from "@/lib/format-currency"

function formatShortDate(dateInput: Date | string) {
  return new Date(dateInput).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function ProjectReceiptsTable({
  receipts,
  currency,
  title,
}: {
  receipts: AdminProjectReceiptDto[]
  currency: string
  title?: ReactNode
}) {
  const columns = useMemo<ColumnDef<AdminProjectReceiptDto>[]>(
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
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "totalCents",
        header: "Total",
        cell: ({ getValue }) =>
          formatCompactCurrency(getValue<number>(), currency),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
      {
        accessorKey: "paidCents",
        header: "Paid",
        cell: ({ getValue }) =>
          formatCompactCurrency(getValue<number>(), currency),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
      {
        accessorKey: "date",
        header: "Date",
        accessorFn: (row) => row.expenseDate ?? row.createdAt,
        cell: ({ getValue }) => formatShortDate(getValue<Date>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
    ],
    [currency]
  )

  const table = useDataTable({ data: receipts, columns })

  return (
    <DataTable
      table={table}
      title={title}
      onRowClick={(row) => {
        const url = row.original.receiptFileUrl
        if (url) window.open(url, "_blank", "noopener,noreferrer")
      }}
      searchPlaceholder="Search receipts..."
      emptyMessage="No receipts logged yet."
    />
  )
}
