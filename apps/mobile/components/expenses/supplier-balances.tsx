import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { PersonRow } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { label, money } from "@/lib/format"
import { balance, type Supplier, totals } from "@/lib/ledger"
import { initials } from "@/lib/payroll"
import { Due } from "./fields"
import { PaymentSheet } from "./payment-sheet"

export function SupplierBalances({ suppliers }: { suppliers: Supplier[] }) {
  const { data } = useWorkspace()
  const [paying, pay] = useState(false)
  const list = suppliers.map((supplier) => {
    const unpaid = data.expenses
      .filter((e) => e.supplierId === supplier.id && balance(e) > 0)
      .sort((x, y) => (x.dueDate ?? "z").localeCompare(y.dueDate ?? "z"))
    return { supplier, unpaid, amounts: totals(unpaid) }
  })
  const owed = list
    .filter((v) => v.unpaid.length)
    .sort(
      (x, y) =>
        x.amounts[0].currency.localeCompare(y.amounts[0].currency) ||
        y.amounts[0].amount - x.amounts[0].amount
    )
  const settled = list.filter((v) => !v.unpaid.length)
  const rows = owed.flatMap((v) => v.unpaid)
  return (
    <>
      <Heading title={`You owe ${owed.length}`}>
        {data.canRecordExpenses && (
          <View style={[p.row, { gap: 16 }]}>
            {rows.length > 0 && (
              <Text
                accessibilityRole="button"
                style={p.link}
                onPress={() => pay(true)}
              >
                Pay all
              </Text>
            )}
            <Text
              accessibilityRole="button"
              style={p.link}
              onPress={() => router.push("/suppliers/new")}
            >
              Add supplier
            </Text>
          </View>
        )}
      </Heading>
      {!owed.length && (
        <Text style={a.copy}>No outstanding balances here.</Text>
      )}
      {owed.map(({ supplier, unpaid, amounts }) => (
        <Pressable
          accessibilityRole="button"
          style={[p.row, p.rule, { paddingVertical: 12, gap: 12 }]}
          key={supplier.id}
          onPress={() => router.push(`/suppliers/${supplier.id}`)}
        >
          <View style={[p.circle, { width: 44, height: 44, borderRadius: 12 }]}>
            <Text style={[a.label, { color: c.muted }]}>
              {initials(supplier.name)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[a.label, { fontSize: 15 }]} numberOfLines={1}>
              {supplier.name}
            </Text>
            <Text style={p.small}>
              {label(supplier.category)} · {unpaid.length}{" "}
              {unpaid.length === 1 ? "receipt" : "receipts"}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end", maxWidth: "45%", gap: 2 }}>
            {amounts.map((t) => (
              <Text
                style={a.label}
                key={t.currency}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(t.amount, t.currency)}
              </Text>
            ))}
            <Due row={unpaid[0]} />
          </View>
        </Pressable>
      ))}
      {settled.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Heading title={`Settled · ${settled.length}`} />
          {settled.map(({ supplier }, i) => (
            <PersonRow
              key={supplier.id}
              name={supplier.name}
              detail={label(supplier.category)}
              note="Settled"
              noteColor={c.green}
              last={i === settled.length - 1}
              onPress={() => router.push(`/suppliers/${supplier.id}`)}
            />
          ))}
        </View>
      )}
      {paying && rows.length > 0 && (
        <PaymentSheet rows={rows} close={() => pay(false)} />
      )}
    </>
  )
}
