"use client"

import { EyeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { ColumnDef } from "@tanstack/react-table"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import Link from "next/link"
import { toLabel } from "@/lib/to-label"

export type UserItem = {
  id: string
  name: string
  email: string
  emailVerified?: boolean
  image?: string | null
  platformRole?: string | null
  primaryOrganization?: string | null
  organizationName?: string | null
  createdAt: Date | string
  deactivatedAt?: Date | string | null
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
  { columnId: "platformRole", allLabel: "All roles", formatOption: toLabel },
  timeFilter("createdAt"),
]

interface UsersTableProps {
  data: UserItem[]
}

export function UsersTable({ data }: UsersTableProps) {
  const columns: ColumnDef<UserItem>[] = [
    {
      accessorKey: "name",
      header: "User",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-8 border">
            {row.original.image ? (
              <AvatarImage src={row.original.image} alt={row.original.name} />
            ) : null}
            <AvatarFallback className="bg-primary/10 font-medium text-primary text-xs">
              {getInitials(row.original.name)}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium text-foreground text-sm">
            {row.original.name}
          </span>
          {row.original.deactivatedAt ? (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-medium text-destructive text-xs">
              Deactivated
            </span>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <span className="font-medium text-muted-foreground text-sm">
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: "platformRole",
      header: "Role",
      cell: ({ row }) => {
        const role = row.original.platformRole
        if (role === "super_admin") {
          return (
            <Badge
              variant="outline"
              className="border-success/20 bg-success/10 font-medium text-success text-xs capitalize"
            >
              Super Admin
            </Badge>
          )
        }
        if (role === "support") {
          return (
            <Badge
              variant="outline"
              className="border-warning/20 bg-warning/10 font-medium text-warning text-xs capitalize"
            >
              Support
            </Badge>
          )
        }
        return (
          <Badge variant="secondary" className="font-medium text-xs capitalize">
            User
          </Badge>
        )
      },
    },
    {
      accessorKey: "organizationName",
      header: "Organization",
      cell: ({ row }) => {
        const org =
          row.original.organizationName || row.original.primaryOrganization
        return (
          <span className="font-medium text-muted-foreground text-xs sm:text-sm">
            {org || "Unassigned"}
          </span>
        )
      },
    },
    {
      accessorKey: "createdAt",
      filterFn: withinDays,
      header: "Created",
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
            <Link href={`/users/${row.original.id}`}>
              <HugeiconsIcon icon={EyeIcon} className="size-3.5 text-primary" />
              <span>View</span>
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
      searchPlaceholder="Search users by name or email"
      filters={FILTERS}
      emptyMessage="No users yet."
    />
  )
}
