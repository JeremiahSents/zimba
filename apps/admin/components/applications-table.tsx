"use client"

import { EyeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { ColumnDef } from "@tanstack/react-table"
import { Button } from "@workspace/ui/components/button"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import Link from "next/link"
import { StatusBadge } from "@/components/status-badge"
import { toLabel } from "@/lib/to-label"

export type ApplicationItem = {
  id: string
  fullName: string
  email: string
  companyName: string
  industry: string | null
  country: string | null
  status: string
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
  {
    columnId: "status",
    allLabel: "All statuses",
    // Stored as "rejected"; a declined request is what admins call it.
    formatOption: (status) =>
      status === "rejected" ? "Declined" : toLabel(status),
  },
  timeFilter("createdAt"),
]

interface ApplicationsTableProps {
  data: ApplicationItem[]
}

export function ApplicationsTable({ data }: ApplicationsTableProps) {
  const columns: ColumnDef<ApplicationItem>[] = [
    {
      accessorKey: "companyName",
      header: "Company",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground text-sm">
            {row.original.companyName}
          </span>
          <span className="text-muted-foreground text-xs">
            {row.original.industry || "General Industry"}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "fullName",
      header: "Applicant",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground text-sm">
            {row.original.fullName}
          </span>
          <span className="text-muted-foreground text-xs">
            {row.original.email}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "country",
      header: "Country",
      cell: ({ row }) => (
        <span className="font-medium text-muted-foreground text-xs sm:text-sm">
          {row.original.country || "—"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        // Stored as "rejected"; a declined request is what admins call it.
        <StatusBadge
          status={
            row.original.status === "rejected"
              ? "declined"
              : row.original.status
          }
        />
      ),
    },
    {
      accessorKey: "createdAt",
      filterFn: withinDays,
      header: "Submitted",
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
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-8 gap-1.5 rounded-lg px-2.5"
          >
            <Link href={`/applications/${row.original.id}`}>
              <HugeiconsIcon icon={EyeIcon} className="size-3.5 text-primary" />
              <span>Review</span>
            </Link>
          </Button>
        </div>
      ),
    },
  ]

  const table = useDataTable({ data, columns })

  return (
    <DataTable
      table={table}
      searchPlaceholder="Search applications by company or name"
      filters={FILTERS}
      emptyMessage="No applications yet."
    />
  )
}
