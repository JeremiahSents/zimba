"use client"

import { Field, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { useState } from "react"
import { usePayroll } from "@/components/payroll/payroll-context"
import { Picker } from "@/components/shared/picker"

const methods = [
  { value: "cash", label: "Cash" },
  { value: "mobile_money", label: "Mobile money" },
  { value: "bank", label: "Bank transfer" },
]

/** How wages were paid. Render `fields`; `details` goes with the change. */
export function usePaymentFields() {
  const { today } = usePayroll()
  const [method, setMethod] = useState("cash")
  const [paymentDate, setPaymentDate] = useState(today)
  const [reference, setReference] = useState("")
  // One key per dialog, so a double click cannot record the wages twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const fields = (
    <>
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
        <FieldLabel htmlFor="pay-reference">Reference (optional)</FieldLabel>
        <Input
          id="pay-reference"
          value={reference}
          maxLength={240}
          onChange={(e) => setReference(e.target.value)}
        />
      </Field>
    </>
  )
  return {
    fields,
    ready: Boolean(paymentDate),
    details: {
      method: method as "cash" | "mobile_money" | "bank",
      paymentDate,
      reference: reference.trim() || undefined,
      idempotencyKey,
    },
  }
}
