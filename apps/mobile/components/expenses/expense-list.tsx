import type { MobileWorkspace } from "@workspace/api/schemas"
import { Text, View } from "react-native"
import { Badge, CardLink, s } from "@/components/shared/ui"
import { day, money } from "@/lib/format"
export function ExpenseList({ items }: { items: MobileWorkspace["expenses"] }) {
  if (!items.length) return <Text style={s.note}>No expenses to show.</Text>
  return items.map((item) => (
    <CardLink key={item.id} href={`/expenses/${item.id}`}>
      <View style={s.row}>
        <Text style={s.body}>{item.supplier}</Text>
        <Badge status={item.status} />
      </View>
      <Text style={s.note}>{item.projectName}</Text>
      <View style={s.row}>
        <Text style={s.body}>{money(item.amount, item.currency)}</Text>
        <Text style={s.note}>{day(item.date)}</Text>
      </View>
    </CardLink>
  ))
}
