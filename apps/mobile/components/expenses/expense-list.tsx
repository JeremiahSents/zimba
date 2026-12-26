import { router } from "expo-router"
import type { ReactNode } from "react"
import { Pressable, Text, View } from "react-native"
import { DashboardList, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { useWorkspace } from "@/core/workspace/context"
import { day, money } from "@/lib/format"
import { balance, type Receipt, receiptName } from "@/lib/ledger"
import { Due } from "./fields"

/** A page that ends in a list of receipts. */
export function ExpenseList({
  header,
  children,
  items,
}: {
  header: ReactNode
  children: ReactNode
  items: Receipt[]
}) {
  const { data } = useWorkspace()
  return (
    <DashboardList
      header={header}
      sections={items.length ? [{ key: "receipts", data: items }] : []}
      itemKey={(r: Receipt) => r.id}
      renderItem={(r) => (
        <View style={p.rule}>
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
              accessibilityRole="button"
              style={[p.link, { alignSelf: "flex-end" }]}
              onPress={() =>
                router.push({ pathname: "/expenses/pay", params: { id: r.id } })
              }
            >
              Record payment
            </Text>
          )}
        </View>
      )}
    >
      {children}
    </DashboardList>
  )
}
