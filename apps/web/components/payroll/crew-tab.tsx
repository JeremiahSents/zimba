"use client"

import type { ColumnDef } from "@tanstack/react-table"
import {
  owed,
  type PayrollWorker,
  payPeriodOf,
  periodTypeOf,
  rateLabel,
  workerLine,
} from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  DataTable,
  type DataTableFilter,
  useDataTable,
} from "@workspace/ui/components/data-table"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import { type ReactNode, useMemo, useState } from "react"
import { usePayroll } from "@/components/payroll/payroll-context"
import { WorkerDetail } from "@/components/payroll/worker-detail"
import { WorkerForm } from "@/components/payroll/worker-form"
import {
  MobileDataCard,
  MobileDataMeta,
} from "@/components/shared/mobile-data-card"
import { formatMoney, formatTitleCase } from "@/lib/format"

const FILTERS: DataTableFilter[] = [
  { columnId: "project", allLabel: "All projects" },
  { columnId: "trade", allLabel: "All trades" },
]

export function CrewTab() {
  const { payroll, projects, canEdit } = usePayroll()
  const [editing, setEditing] = useState<PayrollWorker | "new" | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const crew = payroll.workers.filter((w) => w.archived === showArchived)
  const archivedCount = payroll.workers.filter((w) => w.archived).length
  const viewing = payroll.workers.find((w) => w.id === viewingId)
  const canAdd = canEdit && projects.some((p) => p.status === "active")

  const actions = (
    <div className="flex gap-2">
      {archivedCount || showArchived ? (
        <Button
          variant="ghost"
          onClick={() => setShowArchived((shown) => !shown)}
        >
          {showArchived ? "Show active" : `Archived (${archivedCount})`}
        </Button>
      ) : null}
      {canAdd ? (
        <Button onClick={() => setEditing("new")}>Add worker</Button>
      ) : null}
    </div>
  )

  return (
    <div className="grid gap-4">
      {crew.length ? (
        <CrewTable
          crew={crew}
          title={showArchived ? "Archived workers" : "Crew"}
          action={actions}
          onView={setViewingId}
        />
      ) : (
        <EmptyState
          title="No workers here yet"
          description="Add the people on this site with their rate, then log the days they work."
          preview={<EmptyStateRows />}
          action={actions}
        />
      )}
      {viewing ? (
        <WorkerDetail
          worker={viewing}
          onClose={() => setViewingId(null)}
          onEdit={() => {
            setViewingId(null)
            setEditing(viewing)
          }}
        />
      ) : null}
      {editing ? (
        <WorkerForm
          worker={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}

function CrewTable({
  crew,
  title,
  action,
  onView,
}: {
  crew: PayrollWorker[]
  title: string
  action: ReactNode
  onView: (workerId: string) => void
}) {
  const { payroll, projects, today } = usePayroll()
  const columns = useMemo<ColumnDef<PayrollWorker>[]>(() => {
    const projectOf = (worker: PayrollWorker) =>
      projects.find((project) => project.id === worker.projectId)
    return [
      {
        accessorKey: "name",
        header: "Worker",
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
        meta: { truncate: true },
      },
      { accessorKey: "trade", header: "Trade" },
      {
        id: "project",
        accessorFn: (worker) => formatTitleCase(projectOf(worker)?.name ?? "—"),
        header: "Project",
      },
      {
        id: "rate",
        accessorFn: rateLabel,
        header: "Rate",
        enableSorting: false,
        meta: { cellClassName: "whitespace-nowrap tabular-nums" },
      },
      {
        id: "line",
        accessorFn: (worker) =>
          workerLine(worker, projectOf(worker)?.lines ?? [])?.name,
        header: "Budget line",
        cell: ({ getValue }) =>
          getValue<string | undefined>() ?? (
            <Badge variant="warning">No budget line</Badge>
          ),
      },
      {
        id: "owed",
        accessorFn: (worker) =>
          owed(
            payroll,
            worker,
            payPeriodOf(periodTypeOf(worker.payBasis), today)
          ).amount,
        header: "Owed now",
        cell: ({ getValue }) => formatMoney(getValue<number>()),
        meta: {
          align: "right",
          cellClassName: "whitespace-nowrap tabular-nums",
        },
      },
    ]
  }, [payroll, projects, today])
  const table = useDataTable({ data: crew, columns })

  return (
    <DataTable
      table={table}
      title={title}
      action={action}
      searchPlaceholder="Search workers"
      filters={FILTERS}
      onRowClick={(row) => onView(row.original.id)}
      renderMobileRow={(row) => (
        <button
          type="button"
          className="block w-full text-left"
          onClick={() => onView(row.original.id)}
        >
          <MobileDataCard
            eyebrow={row.getValue<string>("project")}
            title={<span className="font-medium">{row.original.name}</span>}
            value={formatMoney(row.getValue<number>("owed"))}
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <MobileDataMeta label="Trade">
                {row.original.trade}
              </MobileDataMeta>
              <MobileDataMeta label="Rate">
                {rateLabel(row.original)}
              </MobileDataMeta>
            </dl>
          </MobileDataCard>
        </button>
      )}
    />
  )
}
