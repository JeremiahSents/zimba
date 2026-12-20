import type { MobileWorkspace } from "@workspace/api/schemas"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { useWorkspace } from "@/core/workspace/context"
import { day, money } from "@/lib/format"
import { balance, type Receipt, receiptName } from "@/lib/ledger"
import { Due } from "./fields"
import { PaymentSheet } from "./payment-sheet"
export function ExpenseList({ items }: { items: MobileWorkspace["expenses"] }) {
  const { data } = useWorkspace()
  const [pay, show] = useState<Receipt | null>(null)
  return (
    <View>
      {!items.length && <Text style={a.copy}>No receipts to show.</Text>}
      {items.map((r) => (
        <View key={r.id} style={p.rule}>
          <Pressable
            style={p.between}
            onPress={() => router.push(`/expenses/${r.id}`)}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={a.label}>{r.supplier}</Text>
              <Text style={p.small} numberOfLines={1}>
                {receiptName(r)}
              </Text>
              <Text style={p.small}>
                {r.projectName} · {day(r.date)}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", maxWidth: "48%", gap: 4 }}>
              <Text style={a.label} numberOfLines={1} adjustsFontSizeToFit>
                {money(balance(r) || r.amount, r.currency)}
              </Text>
              <Due row={r} />
            </View>
          </Pressable>
          {data.canRecordExpenses && !!r.supplierId && balance(r) > 0 && (
            <Text
              style={[p.link, { alignSelf: "flex-end" }]}
              onPress={() => show(r)}
            >
              Record payment
            </Text>
          )}
        </View>
      ))}
      {pay && <PaymentSheet rows={[pay]} close={() => show(null)} />}
    </View>
  )
}
