"use client"

import {
  netOf,
  type PayrollRun,
  periodName,
  periodRange,
  rateLabel,
  type WagePeriod,
  workText,
} from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { useState } from "react"
import { AdvanceDialog } from "@/components/payroll/advance-dialog"
import { BudgetImpact } from "@/components/payroll/budget-impact"
import { BudgetLinePicker } from "@/components/payroll/budget-line-picker"
import { PayrollPdfButton, PeriodBadge } from "@/components/payroll/controls"
import { PayDialog } from "@/components/payroll/pay-dialog"
import { usePayroll } from "@/components/payroll/payroll-context"
import { formatMoney, formatShortDate } from "@/lib/format"

/** One week or month of wages: who worked, what they are owed, and paying it. */
export function PayRunSheet({
  period,
  run,
  preparing,
  onLine,
  onClose,
}: {
  period: WagePeriod
  /** Missing until the run has a budget line and is built from the days logged. */
  run?: PayrollRun
  preparing: boolean
  onLine: (lineId: string) => void
  onClose: () => void
}) {
  const { payroll, projects, canEdit } = usePayroll()
  const [advanceFor, setAdvanceFor] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const project = projects.find((p) => p.id === period.projectId)
  const workerOf = (id: string) => payroll.workers.find((w) => w.id === id)
  const paid = run?.status === "paid"
  const advanceLine = run?.lines.find((l) => l.workerId === advanceFor)
  const line = project?.lines.find((l) => l.id === run?.lineId)

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>{project?.name}</SheetTitle>
            <PeriodBadge period={period} />
            <Badge variant={paid ? "success" : "warning"}>
              {paid ? "Paid" : "Draft"}
            </Badge>
          </div>
          <SheetDescription>{periodRange(period)}</SheetDescription>
        </SheetHeader>
        <div className="grid flex-1 content-start gap-6 overflow-y-auto px-6">
          {project && !paid && (run || !preparing) ? (
            <div className="grid gap-2">
              <p className="font-medium">Charge wages to</p>
              <BudgetLinePicker
                project={project}
                value={run?.lineId ?? null}
                disabled={preparing || !canEdit}
                onChange={onLine}
              />
            </div>
          ) : null}
          {run ? (
            <>
              {line ? (
                <BudgetImpact line={line} wages={paid ? 0 : netOf(run)} />
              ) : null}
              <div>
                {run.lines.map((l) => {
                  const worker = workerOf(l.workerId)
                  const name = worker?.name ?? "Removed worker"
                  return (
                    <div
                      key={l.workerId}
                      className="flex flex-wrap items-center justify-between gap-3 border-t py-3"
                    >
                      <div>
                        <p className="font-medium">{name}</p>
                        <p className="text-muted-foreground text-xs">
                          {workText(l.halfDays)} · {rateLabel(l)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right tabular-nums">
                          <p className="font-medium">
                            {formatMoney(l.gross - l.advance)}
                          </p>
                          {l.advance ? (
                            <p className="text-muted-foreground text-xs">
                              {formatMoney(l.gross)} less{" "}
                              {formatMoney(l.advance)} advance
                            </p>
                          ) : null}
                        </div>
                        {paid || !canEdit ? null : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setAdvanceFor(l.workerId)}
                          >
                            Advance
                          </Button>
                        )}
                        <PayrollPdfButton
                          payRunId={run.id}
                          worker={{ id: l.workerId, name }}
                          name={periodName(run)}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
              {paid && run.paidAt ? (
                <p className="text-muted-foreground text-xs">
                  Paid {formatShortDate(run.paidAt)}
                  {run.paidBy ? ` by ${run.paidBy}` : ""}
                  {run.reference ? ` · ${run.reference}` : ""}
                </p>
              ) : null}
            </>
          ) : preparing ? (
            <p className="text-muted-foreground">Adding up the days logged…</p>
          ) : (
            <p className="text-muted-foreground">
              Choose a budget line to see each worker's wages.
            </p>
          )}
        </div>
        {run ? (
          <SheetFooter className="flex-row flex-wrap items-center justify-between border-t">
            <div>
              <p className="text-muted-foreground text-xs">
                {paid ? "Net paid" : "Net to pay"}
              </p>
              <p className="font-heading text-lg tabular-nums tracking-[-0.03em]">
                {formatMoney(netOf(run))}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <PayrollPdfButton
                payRunId={run.id}
                name={`${project?.name}-${periodName(run)}`}
              />
              {paid ? null : payroll.canPay ? (
                <Button
                  disabled={preparing || netOf(run) <= 0}
                  onClick={() => setPaying(true)}
                >
                  Mark as paid
                </Button>
              ) : (
                <p className="max-w-40 text-muted-foreground text-xs">
                  An owner or accountant can mark this as paid.
                </p>
              )}
            </div>
          </SheetFooter>
        ) : null}
        {run && advanceLine ? (
          <AdvanceDialog
            payRunId={run.id}
            line={advanceLine}
            name={workerOf(advanceLine.workerId)?.name ?? "this worker"}
            onClose={() => setAdvanceFor(null)}
          />
        ) : null}
        {run && paying ? (
          <PayDialog
            run={run}
            onClose={() => setPaying(false)}
            onPaid={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
