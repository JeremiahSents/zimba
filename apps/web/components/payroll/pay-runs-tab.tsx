"use client"

import {
  periodRange,
  salariedWorkers,
  type WagePeriod,
  wageLine,
  whoText,
} from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import { useState } from "react"
import { PeriodBadge } from "@/components/payroll/controls"
import { PayRunSheet } from "@/components/payroll/pay-run-sheet"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { SalaryDialog } from "@/components/payroll/salary-dialog"
import { formatMoney } from "@/lib/format"

const groups = [
  { status: "due", title: "Due", tone: "warning" },
  { status: "missed", title: "Missed", tone: "destructive" },
  { status: "paid", title: "Paid", tone: "success" },
] as const

export function PayRunsTab({
  projectId,
  periods,
}: {
  projectId: string
  periods: WagePeriod[]
}) {
  const { payroll, projects, canEdit } = usePayroll()
  const { pending, send } = usePayrollChange()
  const [open, setOpen] = useState<WagePeriod | null>(null)
  /** The run just rebuilt from the days logged, so its figures are current. */
  const [readyId, setReadyId] = useState<string | null>(null)

  const [salary, setSalary] = useState(false)
  const salaried = salariedWorkers(payroll, projects).filter(
    (w) => projectId === "all" || w.projectId === projectId
  )

  function prepare(period: WagePeriod, lineId: string) {
    send(
      {
        action: "prepare",
        projectId: period.projectId,
        lineId,
        periodType: period.periodType,
        periodStart: period.periodStart,
      },
      { done: setReadyId }
    )
  }
  function openPeriod(period: WagePeriod) {
    setOpen(period)
    setReadyId(period.status === "paid" ? (period.run?.id ?? null) : null)
    if (period.status === "paid") return
    const project = projects.find((p) => p.id === period.projectId)
    const line = project && wageLine(payroll, project, period)
    if (line) prepare(period, line.id)
  }

  return (
    <div className="grid gap-6">
      {payroll.canPay && salaried.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">
            Monthly staff can be paid without logging days.
          </p>
          <Button onClick={() => setSalary(true)}>Pay salary</Button>
        </div>
      ) : null}
      {periods.length ? null : (
        <EmptyState
          title="No pay runs yet"
          description="Log days in the Attendance tab and each week or month with wages shows up here, ready to pay. Salaries you record show here too."
          preview={<EmptyStateRows />}
        />
      )}
      {groups.map(({ status, title, tone }) => {
        const rows = periods.filter((p) => p.status === status)
        return rows.length ? (
          <section key={status} className="grid gap-3">
            <h2 className="flex items-center gap-2 font-heading font-semibold text-base">
              {title}
              <Badge variant={tone}>{rows.length}</Badge>
            </h2>
            <div className="overflow-hidden rounded-xl border bg-card">
              {rows.map((period) => (
                <div
                  key={
                    period.run?.id ??
                    `${period.projectId}:${period.periodType}:${period.periodStart}`
                  }
                  className="flex flex-wrap items-center justify-between gap-3 border-b p-4 last:border-0"
                >
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">
                        {projects.find((p) => p.id === period.projectId)
                          ?.name ?? "Project"}
                      </p>
                      <PeriodBadge period={period} />
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {periodRange(period)} · {whoText(period, payroll.workers)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="font-semibold tabular-nums">
                      {formatMoney(period.amount)}
                    </p>
                    {canEdit || status === "paid" ? (
                      <Button
                        variant={status === "paid" ? "outline" : "default"}
                        size="sm"
                        disabled={pending}
                        onClick={() => openPeriod(period)}
                      >
                        {status === "paid" ? "View" : "Review"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null
      })}
      {salary ? (
        <SalaryDialog workers={salaried} onClose={() => setSalary(false)} />
      ) : null}
      {open ? (
        <PayRunSheet
          period={open}
          run={payroll.payRuns.find((r) => r.id === readyId)}
          preparing={pending}
          onLine={(lineId) => prepare(open, lineId)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  )
}
