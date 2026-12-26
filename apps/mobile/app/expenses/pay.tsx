import { randomUUID } from "expo-crypto"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { owedBySupplier } from "@/components/expenses/owed"
import { Pills, p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { colors as c, Missing } from "@/components/shared/ui"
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

export default function Pay() {
  const { data } = useWorkspace()
  const { id, supplierId, all } = useLocalSearchParams<{
    id?: string
    supplierId?: string
    all?: string
  }>()
  const [rows] = useState(() => {
    if (id) return data.expenses.filter((e) => e.id === id && balance(e) > 0)
    if (!supplierId && !all) return []
    const suppliers = supplierId
      ? data.suppliers.filter((s) => s.id === supplierId)
      : data.suppliers
    return owedBySupplier(suppliers, data.expenses).owed.flatMap(
      (v) => v.unpaid
    )
  })
  if (!rows.length || !data.canRecordExpenses) return <Missing />
  return <PaymentForm rows={rows} />
}

function PaymentForm({ rows }: { rows: Receipt[] }) {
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
    router.back()
    await afterSave()
  }
  return (
    <Screen
      title={batch ? `Pay ${entries.length} receipts` : "Record payment"}
      back={() => {
        if (!busy) router.back()
      }}
    >
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={{ gap: 14 }}>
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
            <Text style={a.label}>
              {rows[0].supplier} · {rows[0].projectName}
            </Text>
            <Field
              label={`Amount paid · ${first.currency}`}
              value={amount}
              keyboardType="decimal-pad"
              onChangeText={(v) => setAmount(v.replaceAll(",", ""))}
            />
            <Text style={p.small}>
              Balance {money(first.amountCents / 100, first.currency)}. Enter
              less for a part payment.
            </Text>
          </>
        )}
        <Text style={a.label}>Paid by</Text>
        <Pills items={methods} value={method} change={set} />
        <DateField label="Date" value={date} onChange={setDate} />
        <Field
          label="Reference"
          value={reference}
          maxLength={240}
          onChangeText={ref}
        />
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
      </View>
      <View style={a.footer}>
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
            busy
              ? "Recording…"
              : batch
                ? "Record all payments"
                : "Record payment"
          }
          disabled={invalid || busy}
          onPress={() => run(save)}
        />
      </View>
    </Screen>
  )
}
