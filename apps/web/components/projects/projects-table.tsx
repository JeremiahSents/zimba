"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Badge } from "@workspace/ui/components/badge"
import {
  DataTable,
  type DataTableFilter,
  useDataTable,
} from "@workspace/ui/components/data-table"
import { Progress } from "@workspace/ui/components/progress"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import {
  budgetTones,
  ProjectRow,
} from "@/components/dashboard/projects-section"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { formatCurrency, formatShortDate, formatTitleCase } from "@/lib/format"
import { getProjectHealth } from "@/lib/project-insights"
import type { ProjectDashboardResponse } from "@/lib/types"

const FILTERS: DataTableFilter[] = [
  { columnId: "health", allLabel: "All statuses" },
  {
    columnId: "location",
    allLabel: "All locations",
    formatOption: formatTitleCase,
  },
]

const COLUMNS: ColumnDef<ProjectDashboardResponse>[] = [
  {
    accessorKey: "name",
    header: "Project",
    cell: ({ row }) => (
      <span className="font-medium">{formatTitleCase(row.original.name)}</span>
    ),
    meta: { truncate: true },
  },
  {
    accessorKey: "location",
    header: "Location",
    cell: ({ row }) => formatTitleCase(row.original.location),
  },
  {
    id: "health",
    accessorFn: (project) => budgetTones[getProjectHealth(project.pct)].label,
    header: "Status",
    cell: ({ row }) => {
      const tone = budgetTones[getProjectHealth(row.original.pct)]
      return <Badge variant={tone.badge}>{tone.label}</Badge>
    },
  },
  {
    accessorKey: "pct",
    header: "Budget used",
    cell: ({ row }) => {
      const { pct, name } = row.original
      return (
        <div className="flex items-center gap-2.5">
          <Progress
            value={Math.min(Math.max(pct, 0), 100)}
            aria-label={`${formatTitleCase(name)} budget used`}
            className={`w-20 ${budgetTones[getProjectHealth(pct)].progress}`}
          />
          <span className="tabular-nums">{pct}%</span>
        </div>
      )
    },
  },
  {
    id: "target_end_date",
    accessorFn: (project) => project.target_end_date ?? undefined,
    header: "Finish",
    sortUndefined: "last",
    cell: ({ row }) =>
      row.original.target_end_date
        ? formatShortDate(row.original.target_end_date)
        : "Not set",
    meta: { cellClassName: "tabular-nums" },
  },
  {
    accessorKey: "spent",
    header: "Spent",
    cell: ({ row }) => formatCurrency(row.original.spent),
    meta: { align: "right", cellClassName: "tabular-nums" },
  },
  {
    accessorKey: "budget",
    header: "Budget",
    cell: ({ row }) => formatCurrency(row.original.budget),
    meta: { align: "right", cellClassName: "tabular-nums" },
  },
]

export function ProjectsTable({
  projects,
  action,
}: {
  projects: ProjectDashboardResponse[]
  action: ReactNode
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()
  const table = useDataTable({ data: projects, columns: COLUMNS })

  return (
    <DataTable
      table={table}
      title="All projects"
      action={action}
      searchPlaceholder="Search projects..."
      filters={FILTERS}
      onRowClick={(row) => router.push(`/${slug}/projects/${row.original.id}`)}
      renderMobileRow={(row) => (
        <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-border">
          <ProjectRow project={row.original} />
        </div>
      )}
    />
  )
}
