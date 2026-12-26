"use client"

import {
  type ColumnDef,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table"
import { buttonVariants } from "@workspace/ui/components/button"
import { DataTable } from "@workspace/ui/components/data-table"
import { Progress } from "@workspace/ui/components/progress"
import Link from "next/link"
import { type ReactNode, useMemo, useState } from "react"
import {
  MobileDataCard,
  MobileDataMeta,
} from "@/components/shared/mobile-data-card"
import { formatCurrency, formatPercent } from "@/lib/format"
import type { ProjectDashboardResponse } from "@/lib/types"

export function ReportsTable({
  projects,
  selectedId,
  title,
}: {
  projects: ProjectDashboardResponse[]
  selectedId: string
  title?: ReactNode
}) {
  const [filter, setFilter] = useState("")
  const [sorting, setSorting] = useState<SortingState>([])

  const columns = useMemo<ColumnDef<ProjectDashboardResponse>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Project",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-foreground">
              {row.original.name}
            </span>
            {row.original.location && (
              <span className="text-muted-foreground text-xs">
                {row.original.location}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "budget",
        header: "Budget",
        cell: ({ getValue }) => formatCurrency(getValue<number>()),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        accessorKey: "remaining",
        header: "Remaining",
        cell: ({ getValue }) => formatCurrency(getValue<number>()),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        accessorKey: "pct",
        header: "Utilization",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <Progress value={row.original.pct} className="h-2 w-24" />
            <span className="font-medium text-xs tabular-nums">
              {formatPercent(row.original.pct)}
            </span>
          </div>
        ),
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <ReportLink
            projectId={row.original.id}
            selected={row.original.id === selectedId}
          />
        ),
      },
    ],
    [selectedId]
  )

  const table = useReactTable({
    data: projects,
    columns,
    state: { globalFilter: filter, sorting },
    onGlobalFilterChange: setFilter,
    onSortingChange: setSorting,
    // Choosing a project reloads the rows and shouldn't lose the reader's page.
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  })

  const totalRows = table.getFilteredRowModel().rows.length

  return (
    <DataTable
      table={table}
      title={title}
      rowNumbers
      search={{
        value: filter,
        onChange: (value) => {
          setFilter(value)
          table.setPageIndex(0)
        },
        placeholder: "Search reports...",
        label: "Search project reports",
      }}
      emptyMessage="No project reports match your search."
      footerNote={`Showing ${totalRows} of ${projects.length} project reports`}
      renderMobileRow={(row) => {
        const project = row.original
        return (
          <MobileDataCard
            eyebrow="Project report"
            title={project.name}
            value={formatPercent(project.pct)}
          >
            <Progress value={project.pct} className="mb-4" />
            <dl className="grid grid-cols-2 gap-4">
              <MobileDataMeta label="Budget">
                {formatCurrency(project.budget)}
              </MobileDataMeta>
              <MobileDataMeta label="Remaining">
                {formatCurrency(project.remaining)}
              </MobileDataMeta>
            </dl>
            <div className="mt-4 flex justify-end border-t pt-3">
              <ReportLink
                projectId={project.id}
                selected={project.id === selectedId}
              />
            </div>
          </MobileDataCard>
        )
      }}
    />
  )
}

/** Loads a project into the report builder above the table. */
function ReportLink({
  projectId,
  selected,
}: {
  projectId: string
  selected: boolean
}) {
  return (
    <Link
      href={`?project=${projectId}`}
      aria-current={selected || undefined}
      className={buttonVariants({
        variant: selected ? "secondary" : "outline",
        size: "sm",
      })}
    >
      {selected ? "Selected" : "Create report"}
    </Link>
  )
}
