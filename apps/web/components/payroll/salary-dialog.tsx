"use client"

import {
  type PayrollWorker,
  periodName,
  salaryMonths,
  salaryOf,
  workerLine,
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
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { type FormEvent, useState } from "react"
import { BudgetLinePicker } from "@/components/payroll/budget-line-picker"
import { usePaymentFields } from "@/components/payroll/payment-fields"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { Picker } from "@/components/shared/picker"
import { formatMoney } from "@/lib/format"

/** Records a monthly worker's salary without any days logged. */
export function SalaryDialog({
  workers,
  onClose,
}: {
  /** Who can be chosen, at least one. The first is chosen to start with. */
  workers: PayrollWorker[]
  onClose: () => void
}) {
  const { payroll, projects, today } = usePayroll()
  const { pending, send } = usePayrollChange()
  const payment = usePaymentFields()
  const [workerId, setWorkerId] = useState(workers[0]?.id)
  const [monthStart, setMonthStart] = useState<string>()
  // Until they are changed, these follow the worker and month chosen.
  const [typed, setTyped] = useState<string>()
  const [chosenLine, setChosenLine] = useState<string>()
  const worker = workers.find((w) => w.id === workerId)
  const project = projects.find((p) => p.id === worker?.projectId)
  if (!worker || !project) return null

  const months = salaryMonths(worker, today)
  const month = months.find((m) => m.periodStart === monthStart) ?? months[0]
  if (!month) return null
  const { paid, left } = salaryOf(payroll, worker, month.periodStart)
  const amount = Number(typed ?? Math.round(left))
  const lineId = chosenLine ?? workerLine(worker, project.lines)?.id ?? null

  function pay(event: FormEvent) {
    event.preventDefault()
    if (!worker || !month || !lineId) return
    send(
      {
        action: "paySalary",
        workerId: worker.id,
        lineId,
        month: month.periodStart,
        amount,
        ...payment.details,
      },
      {
        success: `${worker.name}’s ${periodName(month)} salary recorded`,
        done: onClose,
      }
    )
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <form onSubmit={pay} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Pay salary</DialogTitle>
            <DialogDescription>
              Records a monthly salary as paid. No days need to be logged, and
              any that are logged for the month count as paid too.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="salary-worker">Worker</FieldLabel>
            <Picker
              id="salary-worker"
              value={worker.id}
              options={workers.map((w) => ({ value: w.id, label: w.name }))}
              onChange={(id) => {
                setWorkerId(id)
                setMonthStart(undefined)
                setTyped(undefined)
                setChosenLine(undefined)
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="salary-month">Month</FieldLabel>
            <Picker
              id="salary-month"
              value={month.periodStart}
              options={months.map((m) => ({
                value: m.periodStart,
                label: periodName(m),
              }))}
              onChange={(start) => {
                setMonthStart(start)
                setTyped(undefined)
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="salary-amount">Amount (USh)</FieldLabel>
            <Input
              id="salary-amount"
              inputMode="numeric"
              value={amount ? amount.toLocaleString("en-US") : ""}
              onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
              required
            />
            <p className="text-muted-foreground text-xs">
              {paid
                ? `${formatMoney(paid)} of ${formatMoney(worker.rate)} is already paid for ${periodName(month)}.`
                : `Full salary is ${formatMoney(worker.rate)} a month.`}
            </p>
          </Field>
          <Field>
            <FieldLabel htmlFor="salary-line">Budget line</FieldLabel>
            <BudgetLinePicker
              id="salary-line"
              project={project}
              value={lineId}
              onChange={setChosenLine}
            />
          </Field>
          {payment.fields}
          <DialogFooter>
            <Button
              type="submit"
              disabled={pending || !payment.ready || !amount || !lineId}
            >
              {pending ? "Saving…" : `Record ${formatMoney(amount)} as paid`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
