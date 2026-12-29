"use client"

import type { ColumnDef } from "@tanstack/react-table"
import {
  periodName,
  periodRange,
  type WagePeriod,
  whoText,
} from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import {
  DataTable,
  type DataTableFilter,
  useDataTable,
} from "@workspace/ui/components/data-table"
import { type ReactNode, useMemo } from "react"
import { PeriodBadge } from "@/components/payroll/controls"
import { usePayroll } from "@/components/payroll/payroll-context"
import { MobileDataCard } from "@/components/shared/mobile-data-card"
import { formatMoney, formatTitleCase } from "@/lib/format"

const STATUS = {
  due: { label: "Due", tone: "warning" },
  missed: { label: "Missed", tone: "destructive" },
  paid: { label: "Paid", tone: "success" },
} as const

const FILTERS: DataTableFilter[] = [
  { columnId: "status", allLabel: "All statuses" },
  { columnId: "project", allLabel: "All projects" },
]

export function PayRunsTable({
  periods,
  action,
  onOpen,
}: {
  periods: WagePeriod[]
  action: ReactNode
  /** Opens a pay run. Someone who can only view may open the paid ones. */
  onOpen: (period: WagePeriod) => void
}) {
  const { payroll, projects } = usePayroll()
  const columns = useMemo<ColumnDef<WagePeriod>[]>(
    () => [
      {
        id: "project",
        accessorFn: (period) =>
          formatTitleCase(
            projects.find((project) => project.id === period.projectId)?.name ??
              "Project"
          ),
        header: "Project",
        cell: ({ getValue }) => (
          <span className="font-medium">{getValue<string>()}</span>
        ),
        meta: { truncate: true },
      },
      {
        id: "period",
        accessorFn: periodName,
        header: "Period",
        enableSorting: false,
        cell: ({ row }) => <PeriodBadge period={row.original} />,
      },
      {
        id: "dates",
        accessorFn: (period) => period.periodStart,
        header: "Dates",
        cell: ({ row }) => periodRange(row.original),
        meta: { cellClassName: "tabular-nums" },
      },
      {
        id: "who",
        accessorFn: (period) => whoText(period, payroll.workers),
        header: "Paid to",
      },
      {
        id: "status",
        accessorFn: (period) => STATUS[period.status].label,
        header: "Status",
        cell: ({ row }) => <StatusBadge period={row.original} />,
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ getValue }) => formatMoney(getValue<number>()),
        meta: { align: "right", cellClassName: "font-medium tabular-nums" },
      },
    ],
    [projects, payroll.workers]
  )
  const table = useDataTable({ data: periods, columns })

  return (
    <DataTable
      table={table}
      title="Pay runs"
      action={action}
      searchPlaceholder="Search pay runs"
      filters={FILTERS}
      onRowClick={(row) => onOpen(row.original)}
      renderMobileRow={(row) => (
        <button
          type="button"
          className="block w-full text-left"
          onClick={() => onOpen(row.original)}
        >
          <MobileDataCard
            eyebrow={`${periodName(row.original)} · ${periodRange(row.original)}`}
            title={
              <span className="font-medium">
                {row.getValue<string>("project")}
              </span>
            }
            value={formatMoney(row.original.amount)}
            status={<StatusBadge period={row.original} />}
          />
        </button>
      )}
    />
  )
}

function StatusBadge({ period }: { period: WagePeriod }) {
  const { label, tone } = STATUS[period.status]
  return <Badge variant={tone}>{label}</Badge>
}
