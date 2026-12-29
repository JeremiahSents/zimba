"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { AdminRecentExpenseDto } from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { type ReactNode, useMemo } from "react"
import { StatusBadge } from "@/components/status-badge"
import { formatCompactCurrency } from "@/lib/format-currency"
import { toLabel } from "@/lib/to-label"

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

const FILTERS: DataTableFilter[] = [
  {
    columnId: "projectName",
    allLabel: "All projects",
    formatOption: toTitleCase,
  },
  { columnId: "status", allLabel: "All statuses", formatOption: toLabel },
  timeFilter("date"),
]

export function RecentExpensesTable({
  expenses,
  currency,
  title,
}: {
  expenses: AdminRecentExpenseDto[]
  currency: string
  title?: ReactNode
}) {
  const columns = useMemo<ColumnDef<AdminRecentExpenseDto>[]>(
    () => [
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date",
        accessorFn: (row) => row.expenseDate ?? row.createdAt,
        cell: ({ getValue }) => formatShortDate(getValue<Date>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        accessorKey: "projectName",
        header: "Project",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ? toTitleCase(value) : "—"
        },
      },
      {
        accessorKey: "supplierName",
        header: "Supplier",
        cell: ({ getValue }) => {
          const value = getValue<string | null>()
          return value ? toTitleCase(value) : "—"
        },
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        accessorKey: "itemCount",
        header: "Receipt",
        cell: ({ getValue }) => {
          const count = getValue<number>()
          return `${count} item${count === 1 ? "" : "s"}`
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "totalCents",
        header: "Amount",
        cell: ({ getValue }) =>
          formatCompactCurrency(getValue<number>(), currency),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
    ],
    [currency]
  )

  const table = useDataTable({ data: expenses, columns })

  return (
    <DataTable
      table={table}
      title={title}
      searchPlaceholder="Search expenses..."
      filters={FILTERS}
      emptyMessage="No expenses match your search."
    />
  )
}
