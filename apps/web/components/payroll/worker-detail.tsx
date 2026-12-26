"use client"

import {
  daysText,
  owed,
  type PayrollWorker,
  payPeriodOf,
  periodName,
  periodRange,
  periodTypeOf,
  rateLabel,
  salariedWorkers,
  workerLine,
  workText,
} from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { useState } from "react"
import { PayrollPdfButton, PeriodBadge } from "@/components/payroll/controls"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { SalaryDialog } from "@/components/payroll/salary-dialog"
import { formatMoney, formatShortDate } from "@/lib/format"

export function WorkerDetail({
  worker,
  onClose,
  onEdit,
}: {
  worker: PayrollWorker
  onClose: () => void
  onEdit: () => void
}) {
  const { payroll, projects, today, canEdit } = usePayroll()
  const { pending, send } = usePayrollChange()
  const [confirming, setConfirming] = useState(false)
  const [paying, setPaying] = useState(false)
  const canPaySalary =
    payroll.canPay && salariedWorkers(payroll, projects).includes(worker)
  const project = projects.find((p) => p.id === worker.projectId)
  const period = payPeriodOf(periodTypeOf(worker.payBasis), today)
  const now = owed(payroll, worker, period)
  const history = payroll.payRuns.flatMap((run) => {
    const line = run.lines.find((l) => l.workerId === worker.id)
    return run.status === "paid" && line ? [{ run, line }] : []
  })
  const facts = [
    ["Rate", rateLabel(worker)],
    ["Project", project?.name ?? "—"],
    ["Budget line", workerLine(worker, project?.lines ?? [])?.name ?? "—"],
    ["Phone", worker.phone ?? "—"],
    ["Started", formatShortDate(worker.startDate)],
    [
      `Owed for ${periodName(period)}`,
      `${formatMoney(now.amount)} · ${daysText(now.halfDays)}`,
    ],
  ]
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{worker.name}</SheetTitle>
          <SheetDescription>{worker.trade}</SheetDescription>
        </SheetHeader>
        <div className="grid flex-1 content-start gap-6 overflow-y-auto px-6">
          <dl className="grid gap-2.5">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-heading font-medium">Payment history</h3>
              {canPaySalary ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPaying(true)}
                >
                  Pay salary
                </Button>
              ) : null}
            </div>
            {history.length ? null : (
              <p className="text-muted-foreground">No payments yet.</p>
            )}
            {history.map(({ run, line }) => (
              <div
                key={run.id}
                className="flex items-center justify-between gap-3 border-t pt-3"
              >
                <div className="grid gap-1">
                  <PeriodBadge period={run} />
                  <p className="font-medium tabular-nums">
                    {formatMoney(line.gross - line.advance)}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {periodRange(run)} · {workText(line.halfDays)}
                  </p>
                </div>
                <PayrollPdfButton
                  payRunId={run.id}
                  worker={worker}
                  name={periodName(run)}
                />
              </div>
            ))}
          </section>
        </div>
        {canEdit && !worker.archived ? (
          <SheetFooter className="flex-row">
            <Button className="flex-1" onClick={onEdit}>
              Edit
            </Button>
            <Button variant="destructive" onClick={() => setConfirming(true)}>
              Archive
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
      {paying ? (
        <SalaryDialog workers={[worker]} onClose={() => setPaying(false)} />
      ) : null}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive {worker.name}?</DialogTitle>
            <DialogDescription>
              {now.amount
                ? `${formatMoney(now.amount)} is still unpaid for ${periodName(period)} and will leave the pay run. `
                : ""}
              Past payments and payslips stay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                send(
                  { action: "archiveWorker", id: worker.id },
                  { success: `${worker.name} archived`, done: onClose }
                )
              }
            >
              Archive worker
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  )
}
