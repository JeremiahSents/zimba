"use client"

import {
  salariedWorkers,
  type WagePeriod,
  wageLine,
} from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import { toast } from "@workspace/ui/components/sonner"
import { useState } from "react"
import { PayRunSheet } from "@/components/payroll/pay-run-sheet"
import { PayRunsTable } from "@/components/payroll/pay-runs-table"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { SalaryDialog } from "@/components/payroll/salary-dialog"

export function PayRunsTab({ periods }: { periods: WagePeriod[] }) {
  const { payroll, projects, canEdit } = usePayroll()
  const { pending, send } = usePayrollChange()
  const [open, setOpen] = useState<WagePeriod | null>(null)
  /** The run just rebuilt from the days logged, so its figures are current. */
  const [readyId, setReadyId] = useState<string | null>(null)

  const [salary, setSalary] = useState(false)
  const salaried = salariedWorkers(payroll, projects)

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
    if (!canEdit && period.status !== "paid") {
      toast.info("Only paid runs can be opened with view access.")
      return
    }
    setOpen(period)
    setReadyId(period.status === "paid" ? (period.run?.id ?? null) : null)
    if (period.status === "paid") return
    const project = projects.find((p) => p.id === period.projectId)
    const line = project && wageLine(payroll, project, period)
    if (line) prepare(period, line.id)
  }

  // Monthly staff can be paid without logging days.
  const paySalary =
    payroll.canPay && salaried.length ? (
      <Button onClick={() => setSalary(true)}>Pay salary</Button>
    ) : null

  return (
    <div className="grid gap-6">
      {periods.length ? (
        <PayRunsTable
          periods={periods}
          action={paySalary}
          onOpen={openPeriod}
        />
      ) : (
        <EmptyState
          title="No pay runs yet"
          description="Log days in the Attendance tab and each week or month with wages shows up here, ready to pay. Salaries you record show here too."
          preview={<EmptyStateRows />}
          action={paySalary}
        />
      )}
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
