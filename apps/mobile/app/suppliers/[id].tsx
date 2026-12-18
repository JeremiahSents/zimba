import { useLocalSearchParams } from "expo-router"
import { Text, View } from "react-native"
import { ExpenseList } from "@/components/expenses/expense-list"
import { Missing, Page, Section, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
export default function Supplier() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const supplier = data.suppliers.find((p) => p.id === id)
  if (!supplier) return <Missing />
  const records = data.expenses.filter((e) => e.supplierId === id)
  return (
    <Page title={supplier.name}>
      <Text style={s.note}>{supplier.category}</Text>
      <View style={s.card}>
        <Text style={s.note}>
          Total incurred · {supplier.expenseCount} expenses
        </Text>
        <Text style={s.heading}>{money(supplier.totalSpent)}</Text>
      </View>
      <Section title="Recent expenses" />
      <ExpenseList items={records} />
    </Page>
  )
}
