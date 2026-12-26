"use client"

import { netOf, type PayrollRun, periodName } from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import type { FormEvent } from "react"
import { usePaymentFields } from "@/components/payroll/payment-fields"
import { usePayrollChange } from "@/components/payroll/payroll-context"
import { formatMoney } from "@/lib/format"

export function PayDialog({
  run,
  onClose,
  onPaid,
}: {
  run: PayrollRun
  onClose: () => void
  onPaid: () => void
}) {
  const { pending, send } = usePayrollChange()
  const payment = usePaymentFields()
  function pay(event: FormEvent) {
    event.preventDefault()
    send(
      {
        action: "pay",
        payRunId: run.id,
        ...payment.details,
      },
      { success: `${periodName(run)} marked as paid`, done: onPaid }
    )
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={pay} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Mark {periodName(run)} as paid</DialogTitle>
            <DialogDescription>
              Records {formatMoney(netOf(run))} in wages as a project expense
              and locks these days.
            </DialogDescription>
          </DialogHeader>
          {payment.fields}
          <DialogFooter>
            <Button type="submit" disabled={pending || !payment.ready}>
              {pending ? "Saving…" : `Mark ${formatMoney(netOf(run))} as paid`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
