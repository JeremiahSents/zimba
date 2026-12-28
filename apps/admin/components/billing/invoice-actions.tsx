"use client"

import type { SubscriptionInvoiceDto } from "@workspace/api"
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
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { toast } from "@workspace/ui/components/sonner"
import { type FormEvent, useState, useTransition } from "react"
import {
  extendInvoiceAction,
  markInvoicePaidAction,
  voidInvoiceAction,
} from "@/core/billing/actions"
import { formatBillAmount } from "@/lib/billing-format"

const METHODS = {
  manual: "Cash, bank or other",
  collecto: "Mobile money, seen in Collecto",
}

const COPY = {
  paid: {
    title: "Mark as paid",
    description: "Records the payment and opens the workspace.",
    submit: "Mark as paid",
    done: "Invoice marked as paid.",
  },
  extend: {
    title: "Give more time",
    description: "The workspace stays open until the new date.",
    submit: "Save date",
    done: "Due date changed.",
  },
  void: {
    title: "Cancel this invoice?",
    description:
      "The organization will not owe this amount, and this cannot be undone.",
    submit: "Cancel invoice",
    done: "Invoice cancelled.",
  },
}
type Kind = keyof typeof COPY

export function InvoiceActions({
  invoice,
}: {
  invoice: SubscriptionInvoiceDto
}) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>("paid")
  const [method, setMethod] = useState<keyof typeof METHODS>("manual")
  const [pending, startTransition] = useTransition()
  const copy = COPY[kind]

  function choose(next: Kind) {
    setKind(next)
    setOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const invoiceId = invoice.id
    startTransition(async () => {
      const result =
        kind === "paid"
          ? await markInvoicePaidAction({
              invoiceId,
              method,
              note: String(form.get("note")),
            })
          : kind === "extend"
            ? await extendInvoiceAction({
                invoiceId,
                dueDate: String(form.get("dueDate")),
              })
            : await voidInvoiceAction({ invoiceId })
      if (!result.success) {
        toast.error(result.error.message)
        return
      }
      toast.success(copy.done)
      setOpen(false)
    })
  }

  return (
    <>
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="outline" onClick={() => choose("paid")}>
          Mark paid
        </Button>
        <Button size="sm" variant="ghost" onClick={() => choose("extend")}>
          Extend
        </Button>
        <Button size="sm" variant="ghost" onClick={() => choose("void")}>
          Cancel
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form className="contents" onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{copy.title}</DialogTitle>
              <DialogDescription>
                {formatBillAmount(invoice.amountCents, invoice.currency)} from{" "}
                {invoice.organizationName}. {copy.description}
              </DialogDescription>
            </DialogHeader>
            {kind === "paid" ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="method">How was it paid?</Label>
                  <Select
                    items={METHODS}
                    value={method}
                    onValueChange={(value) => value && setMethod(value)}
                  >
                    <SelectTrigger id="method" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(METHODS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="note">Reference or note</Label>
                  <Input id="note" name="note" minLength={3} required />
                </div>
              </div>
            ) : null}
            {kind === "extend" ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="due-date">New due date</Label>
                <Input id="due-date" name="dueDate" type="date" required />
              </div>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Back
              </Button>
              <Button
                type="submit"
                variant={kind === "void" ? "destructive" : "default"}
                disabled={pending}
              >
                {pending ? "Saving…" : copy.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
