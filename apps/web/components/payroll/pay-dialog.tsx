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
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { type FormEvent, useState } from "react"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { Picker } from "@/components/shared/picker"
import { formatMoney } from "@/lib/format"

const methods = [
  { value: "cash", label: "Cash" },
  { value: "mobile_money", label: "Mobile money" },
  { value: "bank", label: "Bank transfer" },
]

export function PayDialog({
  run,
  onClose,
  onPaid,
}: {
  run: PayrollRun
  onClose: () => void
  onPaid: () => void
}) {
  const { today } = usePayroll()
  const { pending, send } = usePayrollChange()
  const [method, setMethod] = useState("cash")
  const [paymentDate, setPaymentDate] = useState(today)
  const [reference, setReference] = useState("")
  // One key per dialog, so a double click cannot record the wages twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  function pay(event: FormEvent) {
    event.preventDefault()
    send(
      {
        action: "pay",
        payRunId: run.id,
        method: method as "cash" | "mobile_money" | "bank",
        paymentDate,
        reference: reference.trim() || undefined,
        idempotencyKey,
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
          <Field>
            <FieldLabel htmlFor="pay-method">Paid by</FieldLabel>
            <Picker
              id="pay-method"
              value={method}
              options={methods}
              onChange={setMethod}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pay-date">Payment date</FieldLabel>
            <Input
              id="pay-date"
              type="date"
              max={today}
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pay-reference">
              Reference (optional)
            </FieldLabel>
            <Input
              id="pay-reference"
              value={reference}
              maxLength={240}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending || !paymentDate}>
              {pending ? "Saving…" : `Mark ${formatMoney(netOf(run))} as paid`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
