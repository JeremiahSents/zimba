"use client"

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
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { useState } from "react"
import { usePayroll } from "@/components/payroll/payroll-context"
import { WorkerDetail } from "@/components/payroll/worker-detail"
import { WorkerForm } from "@/components/payroll/worker-form"
import { formatMoney } from "@/lib/format"

export function CrewTab({ projectId }: { projectId: string }) {
  const { payroll, projects, today, canEdit } = usePayroll()
  const [editing, setEditing] = useState<PayrollWorker | "new" | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const inProject = payroll.workers.filter(
    (w) => projectId === "all" || w.projectId === projectId
  )
  const crew = inProject.filter((w) => w.archived === showArchived)
  const archivedCount = inProject.filter((w) => w.archived).length
  const viewing = payroll.workers.find((w) => w.id === viewingId)
  const canAdd = canEdit && projects.some((p) => p.status === "active")

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {crew.length} {showArchived ? "archived" : "active"}{" "}
          {crew.length === 1 ? "worker" : "workers"}
        </p>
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
      </div>
      {crew.length ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Worker</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Budget line</TableHead>
                <TableHead className="text-right">Owed now</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crew.map((worker) => {
                const project = projects.find((p) => p.id === worker.projectId)
                const line = workerLine(worker, project?.lines ?? [])
                const period = payPeriodOf(periodTypeOf(worker.payBasis), today)
                return (
                  <TableRow key={worker.id}>
                    <TableCell>
                      <button
                        type="button"
                        className="text-left font-medium hover:underline"
                        onClick={() => setViewingId(worker.id)}
                      >
                        {worker.name}
                      </button>
                      <p className="text-muted-foreground text-xs">
                        {worker.trade}
                      </p>
                    </TableCell>
                    <TableCell>{project?.name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {rateLabel(worker)}
                    </TableCell>
                    <TableCell>
                      {line?.name ?? (
                        <Badge variant="warning">No budget line</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(owed(payroll, worker, period).amount)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No workers here yet"
          description="Add the people on this site with their rate, then log the days they work."
          preview={<EmptyStateRows />}
          action={
            canAdd ? (
              <Button onClick={() => setEditing("new")}>Add worker</Button>
            ) : null
          }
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
          projectId={projectId === "all" ? undefined : projectId}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}
