"use client"

import type { PayrollRun } from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { type FormEvent, useState } from "react"
import { usePayrollChange } from "@/components/payroll/payroll-context"
import { formatMoney } from "@/lib/format"

export function AdvanceDialog({
  payRunId,
  line,
  name,
  onClose,
}: {
  payRunId: string
  line: PayrollRun["lines"][number]
  name: string
  onClose: () => void
}) {
  const { pending, send } = usePayrollChange()
  const [amount, setAmount] = useState(line.advance ? String(line.advance) : "")
  function save(event: FormEvent) {
    event.preventDefault()
    send(
      {
        action: "advance",
        payRunId,
        workerId: line.workerId,
        advance: Number(amount),
      },
      { success: `Advance saved for ${name}`, done: onClose }
    )
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={save} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Advance for {name}</DialogTitle>
            <DialogDescription>
              Money already given is taken off their {formatMoney(line.gross)}{" "}
              wages.
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Advance amount"
            inputMode="numeric"
            placeholder="0"
            autoFocus
            value={amount && Number(amount).toLocaleString("en-US")}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
          />
          <DialogFooter>
            <Button
              type="submit"
              disabled={pending || Number(amount) > line.gross}
            >
              {Number(amount) > line.gross
                ? "More than the wages"
                : pending
                  ? "Saving…"
                  : "Save advance"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
