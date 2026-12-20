import { randomUUID } from "expo-crypto"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Pills, p, Sheet } from "@/components/projects/project"
import { Action, a, Field } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
import {
  balance,
  cents,
  methodKey,
  methods,
  type Receipt,
  today,
  totals,
} from "@/lib/ledger"
import { useSubmission } from "./fields"

export function PaymentSheet({
  rows,
  close,
}: {
  rows: Receipt[]
  close: () => void
}) {
  const { data, afterSave } = useWorkspace()
  const { busy, run, error } = useSubmission()
  const [entries] = useState(() =>
    rows.map((row) => ({
      receiptId: row.id,
      supplierId: row.supplierId ?? "",
      amountCents: Math.round(balance(row) * 100),
      currency: row.currency,
      idempotencyKey: randomUUID(),
    }))
  )
  const [first] = entries
  const [amount, setAmount] = useState(String(first.amountCents / 100))
  const [method, set] = useState("Cash")
  const [date, setDate] = useState(today)
  const [reference, ref] = useState("")
  const [voucher, toggle] = useState(true)
  const batch = entries.length > 1
  const invalid =
    entries.some((e) => !e.supplierId) ||
    !cents(amount) ||
    cents(amount) > first.amountCents ||
    entries.length > 100
  async function save() {
    const common = {
      method: methodKey(method),
      paymentDate: date,
      reference,
      voucher,
    }
    await saveExpenseChange(
      data.slug,
      batch
        ? { action: "settle", entries, ...common }
        : { action: "payment", ...first, amountCents: cents(amount), ...common }
    )
    close()
    await afterSave()
  }
  return (
    <Sheet
      title={batch ? `Pay ${entries.length} receipts` : "Record payment"}
      close={() => {
        if (!busy) close()
      }}
    >
      <Text style={a.copy}>
        Record a payment you've already made. Zimba doesn't move money.
      </Text>
      {batch ? (
        <View style={{ gap: 6 }}>
          {totals(rows).map((t) => (
            <Text style={p.title} key={t.currency}>
              {money(t.amount, t.currency)}
            </Text>
          ))}
          {rows.map((r) => (
            <View style={p.between} key={r.id}>
              <Text style={[a.copy, { flex: 1 }]}>
                {r.supplier} · {r.projectName}
              </Text>
              <Text style={a.label}>{money(balance(r), r.currency)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          <Field
            label={`Amount paid · ${first.currency}`}
            value={amount}
            keyboardType="decimal-pad"
            onChangeText={(v) => setAmount(v.replaceAll(",", ""))}
          />
          <Text style={p.small}>
            Balance {money(first.amountCents / 100, first.currency)}. Enter less
            for a part payment.
          </Text>
        </>
      )}
      <Text style={a.label}>Paid by</Text>
      <Pills items={methods} value={method} change={set} />
      <View style={a.row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Date"
            value={date}
            placeholder="YYYY-MM-DD"
            onChangeText={setDate}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Reference"
            value={reference}
            maxLength={240}
            onChangeText={ref}
          />
        </View>
      </View>
      <Pressable
        style={p.row}
        onPress={() => toggle(!voucher)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: voucher }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: voucher ? c.green : c.line,
            borderRadius: 6,
          }}
        >
          <Text style={{ color: "white" }}>{voucher ? "✓" : ""}</Text>
        </View>
        <Text style={a.copy}>Create a payment voucher PDF</Text>
      </Pressable>
      {entries.length > 100 && (
        <Text style={a.error}>Select up to 100 receipts at a time.</Text>
      )}
      {error && (
        <Text style={a.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Action
        label={
          busy ? "Recording…" : batch ? "Record all payments" : "Record payment"
        }
        disabled={invalid || busy}
        onPress={() => run(save)}
      />
    </Sheet>
  )
}
