"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { OrganizationOverview } from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { cn } from "@workspace/ui/lib/utils"
import { useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { formatChange } from "@/lib/format-change"
import { formatCompactCurrency } from "@/lib/format-currency"
import { toLabel } from "@/lib/to-label"

const FILTERS: DataTableFilter[] = [
  { columnId: "status", allLabel: "All statuses", formatOption: toLabel },
  { columnId: "plan", allLabel: "All plans" },
  timeFilter("lastExpenseAt"),
]

function formatDay(date: Date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const NUMBER = { align: "right", cellClassName: "tabular-nums" } as const

const COLUMNS: ColumnDef<OrganizationOverview>[] = [
  {
    accessorKey: "name",
    header: "Organization",
    cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    meta: { truncate: true },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "plan",
    accessorFn: (row) => (row.onPlan ? "Paid plan" : "No plan"),
    header: "Plan",
    cell: ({ row }) => (
      <span
        className={row.original.onPlan ? undefined : "text-muted-foreground"}
      >
        {row.original.onPlan ? "Paid plan" : "No plan"}
      </span>
    ),
  },
  { accessorKey: "userCount", header: "Users", meta: NUMBER },
  { accessorKey: "projectCount", header: "Projects", meta: NUMBER },
  {
    accessorKey: "spentCents",
    header: "Spent, 30 days",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCompactCurrency(row.original.spentCents)}
      </span>
    ),
    meta: NUMBER,
  },
  {
    id: "change",
    accessorFn: (row) => row.change ?? undefined,
    header: "Change",
    sortUndefined: "last",
    cell: ({ row }) => {
      const change = formatChange(row.original.change)
      return (
        <span
          className={cn(
            change?.direction === "up" && "text-success",
            change?.direction === "down" && "text-destructive",
            !change && "text-muted-foreground"
          )}
        >
          {change?.label ?? "–"}
        </span>
      )
    },
    meta: NUMBER,
  },
  {
    id: "lastExpenseAt",
    accessorFn: (row) => row.lastExpenseAt ?? undefined,
    filterFn: withinDays,
    header: "Last expense",
    sortUndefined: "last",
    cell: ({ row }) =>
      row.original.lastExpenseAt ? (
        formatDay(row.original.lastExpenseAt)
      ) : (
        <span className="text-muted-foreground">Never</span>
      ),
    meta: NUMBER,
  },
]

export function OrganizationsTable({ data }: { data: OrganizationOverview[] }) {
  const router = useRouter()
  const table = useDataTable({
    data,
    columns: COLUMNS,
    initialSorting: [{ id: "spentCents", desc: true }],
  })

  return (
    <DataTable
      table={table}
      title="All organizations"
      onRowClick={(row) => router.push(`/organizations/${row.original.id}`)}
      searchPlaceholder="Search organizations"
      filters={FILTERS}
      emptyMessage="No organizations yet."
    />
  )
}
