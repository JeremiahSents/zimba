import { Link, useLocalSearchParams } from "expo-router"
import { Text, View } from "react-native"
import { Badge, Missing, Page, Section, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
export default function Expense() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const expense = data.expenses.find((e) => e.id === id)
  if (!expense) return <Missing />
  const supplier = data.suppliers.find((s) => s.id === expense.supplierId)
  const { payments } = expense
  return (
    <Page title={money(expense.amount, expense.currency)}>
      <View style={s.row}>
        <Text style={s.note}>{day(expense.date)}</Text>
        <Badge status={expense.status} />
      </View>
      <View style={s.card}>
        <Text style={s.note}>Paid</Text>
        <Text style={s.body}>{money(expense.paid, expense.currency)}</Text>
        <Text style={s.note}>Project</Text>
        {data.projects.some((p) => p.id === expense.projectId) ? (
          <Link href={`/projects/${expense.projectId}`} style={s.link}>
            {expense.projectName}
          </Link>
        ) : (
          <Text style={s.body}>{expense.projectName}</Text>
        )}
        <Text style={s.note}>Supplier</Text>
        {supplier ? (
          <Link href={`/suppliers/${supplier.id}`} style={s.link}>
            {supplier.name}
          </Link>
        ) : (
          <Text style={s.body}>{expense.supplier}</Text>
        )}
      </View>
      <Section title="Payments" />
      {payments.length ? (
        payments.map((item) => (
          <View style={s.card} key={item.id}>
            <View style={s.row}>
              <Text style={s.body}>{money(item.amount, item.currency)}</Text>
              <Text style={s.note}>Recorded</Text>
            </View>
            <Text style={s.note}>
              {label(item.method)} · {day(item.date)}
            </Text>
          </View>
        ))
      ) : (
        <Text style={s.note}>No payments recorded.</Text>
      )}
    </Page>
  )
}
