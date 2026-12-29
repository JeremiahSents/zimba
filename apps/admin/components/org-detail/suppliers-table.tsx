"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { AdminSupplierWithStatsDto } from "@workspace/api"
import { DataTable, useDataTable } from "@workspace/ui/components/data-table"
import { useRouter } from "next/navigation"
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

function toTitleCase(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ")
    .replace(/\b\p{L}/gu, (match) => match.toUpperCase())
}

export function SuppliersTable({
  suppliers,
  currency,
  organizationId,
  title,
}: {
  suppliers: AdminSupplierWithStatsDto[]
  currency: string
  organizationId: string
  title?: ReactNode
}) {
  const router = useRouter()

  const columns = useMemo<ColumnDef<AdminSupplierWithStatsDto>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Supplier",
        cell: ({ getValue }) => (
          <span className="font-medium text-foreground text-sm">
            {toTitleCase(getValue<string>())}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ? (
            <span className="capitalize">{toTitleCase(value)}</span>
          ) : (
            "—"
          )
        },
      },
      {
        accessorKey: "contact",
        header: "Contact",
        accessorFn: (row) => row.phone ?? row.email ?? "—",
        cell: ({ row }) => row.original.phone ?? row.original.email ?? "—",
      },
      {
        accessorKey: "paymentCount",
        header: "Payments",
        cell: ({ getValue }) => getValue<number>(),
        meta: { align: "right", cellClassName: "tabular-nums" },
      },
      {
        accessorKey: "totalPaidCents",
        header: "Total Paid",
        cell: ({ getValue }) =>
          formatCompactCurrency(getValue<number>(), currency),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        cell: ({ getValue }) => formatShortDate(getValue<Date>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
    ],
    [currency]
  )

  const table = useDataTable({ data: suppliers, columns })

  return (
    <DataTable
      table={table}
      title={title}
      onRowClick={(row) =>
        router.push(
          `/organizations/${organizationId}/suppliers/${row.original.id}`
        )
      }
      searchPlaceholder="Search suppliers..."
      emptyMessage="No suppliers registered yet."
    />
  )
}
