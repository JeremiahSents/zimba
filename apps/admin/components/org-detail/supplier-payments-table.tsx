"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { AdminSupplierPaymentDto } from "@workspace/api"
import { DataTable, useDataTable } from "@workspace/ui/components/data-table"
import { useRouter } from "next/navigation"
import { type ReactNode, useMemo } from "react"
import { formatCompactCurrency } from "@/lib/format-currency"

function formatShortDate(dateInput: Date | string) {
  return new Date(dateInput).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function formatTime(dateInput: Date | string) {
  return new Date(dateInput).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
}

export function SupplierPaymentsTable({
  payments,
  organizationId,
  title,
}: {
  payments: AdminSupplierPaymentDto[]
  organizationId: string
  title?: ReactNode
}) {
  const router = useRouter()

  const columns = useMemo<ColumnDef<AdminSupplierPaymentDto>[]>(
    () => [
      {
        accessorKey: "itemDescription",
        header: "Item",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ? (
            <span className="font-medium text-foreground text-sm">{value}</span>
          ) : (
            "—"
          )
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
        id: "dateTime",
        header: "Date",
        accessorFn: (row) => row.paymentDate ?? row.createdAt,
        cell: ({ getValue }) => {
          const date = getValue<Date>()
          return (
            <div className="flex flex-col whitespace-nowrap leading-tight">
              <span>{formatShortDate(date)}</span>
              <span className="text-muted-foreground text-xs">
                {formatTime(date)}
              </span>
            </div>
          )
        },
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
      emptyMessage="No payments recorded for this supplier yet."
    />
  )
}
