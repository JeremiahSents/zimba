"use client"

import type { ColumnDef } from "@tanstack/react-table"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { StatusBadge } from "@/components/status-badge"
import { TransferActions } from "@/components/transfer-actions"
import { toLabel } from "@/lib/to-label"

export type TransferItem = {
  id: string
  organizationId: string
  organizationName: string
  fromUserName: string
  fromUserEmail: string
  toUserName: string
  toUserEmail: string
  status: string
  reason: string | null
  rejectionReason: string | null
  createdAt: Date | string
}

function getOrdinalSuffix(day: number): string {
  if (day > 3 && day < 21) return "th"
  switch (day % 10) {
    case 1:
      return "st"
    case 2:
      return "nd"
    case 3:
      return "rd"
    default:
      return "th"
  }
}

function formatCreatedDate(dateInput: Date | string) {
  const d = new Date(dateInput)
  const day = d.getDate()
  const month = d.toLocaleDateString("en-US", { month: "long" })
  const year = d.getFullYear()

  return `${day}${getOrdinalSuffix(day)} ${month}, ${year}`
}

const FILTERS: DataTableFilter[] = [
  { columnId: "status", allLabel: "All statuses", formatOption: toLabel },
  timeFilter("createdAt"),
]

interface TransfersTableProps {
  data: TransferItem[]
}

export function TransfersTable({ data }: TransfersTableProps) {
  const columns: ColumnDef<TransferItem>[] = [
    {
      accessorKey: "organizationName",
      header: "Organization",
      cell: ({ row }) => (
        <span className="font-medium text-foreground text-sm">
          {row.original.organizationName}
        </span>
      ),
    },
    {
      accessorKey: "fromUserName",
      header: "From User",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground text-sm">
            {row.original.fromUserName}
          </span>
          <span className="text-muted-foreground text-xs">
            {row.original.fromUserEmail}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "toUserName",
      header: "To User",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground text-sm">
            {row.original.toUserName}
          </span>
          <span className="text-muted-foreground text-xs">
            {row.original.toUserEmail}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "reason",
      header: "Reason",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">
          {row.original.reason || "—"}
        </span>
      ),
      meta: { truncate: true },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "createdAt",
      filterFn: withinDays,
      header: "Requested",
      cell: ({ row }) => (
        <span className="font-medium text-foreground text-xs sm:text-sm">
          {formatCreatedDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Action",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <div className="text-right">
          {row.original.status === "pending" ? (
            <TransferActions transferId={row.original.id} />
          ) : (
            <span className="font-medium text-muted-foreground text-xs capitalize">
              {row.original.status}
            </span>
          )}
        </div>
      ),
    },
  ]

  const table = useDataTable({ data, columns })

  return (
    <DataTable
      table={table}
      searchPlaceholder="Search transfers by organization or user"
      filters={FILTERS}
      emptyMessage="No ownership transfers yet."
    />
  )
}
