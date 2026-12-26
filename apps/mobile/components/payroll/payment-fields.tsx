import { randomUUID } from "expo-crypto"
import { useState } from "react"
import { Text, View } from "react-native"
import { Segmented } from "@/components/payroll/ui"
import { a, Field } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { today } from "@/lib/ledger"

type Method = "cash" | "mobile_money" | "bank"
const methods: { key: Method; label: string }[] = [
  { key: "cash", label: "Cash" },
  { key: "mobile_money", label: "Mobile money" },
  { key: "bank", label: "Bank" },
]

/** How wages were paid. Render `fields`; `details` goes with the change. */
export function usePaymentFields() {
  const [method, setMethod] = useState<Method>("mobile_money")
  const [paymentDate, setPaymentDate] = useState(today())
  const [reference, setReference] = useState("")
  // One key per opened form, so a second tap or a retry can't record the wages twice.
  const [idempotencyKey] = useState(randomUUID)
  const fields = (
    <>
      <View style={{ gap: 6 }}>
        <Text style={a.label}>Paid by</Text>
        <Segmented items={methods} value={method} onChange={setMethod} />
      </View>
      <DateField
        label="Paid on"
        value={paymentDate}
        max={today()}
        onChange={setPaymentDate}
      />
      <Field
        label="Reference (optional)"
        value={reference}
        onChangeText={setReference}
        placeholder="Bulk MoMo 25/12"
      />
    </>
  )
  return {
    fields,
    details: {
      method,
      paymentDate,
      reference: reference.trim() || undefined,
      idempotencyKey,
    },
  }
}

export type PaymentDetails = ReturnType<typeof usePaymentFields>["details"]
