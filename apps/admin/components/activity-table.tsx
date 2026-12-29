"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { formatCreatedDate } from "@/lib/format-currency"

export type ActivityItem = {
  id: string
  action: string
  entityType: string
  entityId: string
  changes: unknown
  createdAt: Date | string
  organizationName: string
  actorName: string
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function getActionBadgeStyle(action: string) {
  const act = action.toLowerCase()
  if (
    act.includes("delete") ||
    act.includes("remove") ||
    act.includes("reject")
  ) {
    return "bg-destructive/10 text-destructive border-destructive/20"
  }
  if (
    act.includes("create") ||
    act.includes("add") ||
    act.includes("restore") ||
    act.includes("approve")
  ) {
    return "bg-success/10 text-success border-success/20"
  }
  if (
    act.includes("archive") ||
    act.includes("update") ||
    act.includes("edit")
  ) {
    return "bg-info/10 text-info border-info/20"
  }
  return "bg-muted text-foreground border-border"
}

const FILTERS: DataTableFilter[] = [
  { columnId: "organizationName", allLabel: "All organizations" },
  { columnId: "action", allLabel: "All actions" },
  timeFilter("createdAt"),
]

interface ActivityTableProps {
  data: ActivityItem[]
}

export function ActivityTable({ data }: ActivityTableProps) {
  const columns: ColumnDef<ActivityItem>[] = [
    {
      accessorKey: "actorName",
      header: "Actor",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-8 border">
            <AvatarFallback className="bg-primary/10 font-medium text-primary text-xs">
              {getInitials(row.original.actorName)}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium text-foreground text-sm">
            {row.original.actorName}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "action",
      header: "Action",
      cell: ({ row }) => (
        <Badge
          variant="outline"
          className={`font-medium font-mono text-xs ${getActionBadgeStyle(
            row.original.action
          )}`}
        >
          {row.original.action}
        </Badge>
      ),
    },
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
      accessorKey: "createdAt",
      filterFn: withinDays,
      header: "Date",
      cell: ({ row }) => (
        <span className="font-medium text-foreground text-xs sm:text-sm">
          {formatCreatedDate(row.original.createdAt)}
        </span>
      ),
    },
  ]

  const table = useDataTable({ data, columns })

  return (
    <DataTable
      table={table}
      searchPlaceholder="Search activity by actor, action or organization"
      filters={FILTERS}
      emptyMessage="No activity yet."
    />
  )
}
