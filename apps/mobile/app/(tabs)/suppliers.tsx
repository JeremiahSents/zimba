import { useState } from "react"
import { Text, View } from "react-native"
import { CardLink, Chevron, Page, Search, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
export default function Suppliers() {
  const [query, setQuery] = useState("")
  const {
    data: { suppliers },
  } = useWorkspace()
  const items = suppliers.filter((item) =>
    [item.name, item.category].some((field) =>
      field.toLowerCase().includes(query.trim().toLowerCase())
    )
  )
  return (
    <Page title="Suppliers" tab>
      <Search
        value={query}
        onChange={setQuery}
        placeholder="Search by supplier or category"
      />
      {items.length ? (
        items.map((item) => (
          <CardLink key={item.id} href={`/suppliers/${item.id}`}>
            <View style={s.row}>
              <Text style={s.heading}>{item.name}</Text>
              <Chevron />
            </View>
            <Text style={s.note}>{item.category}</Text>
            <View style={s.row}>
              <Text style={s.body}>{money(item.totalSpent)}</Text>
              <Text style={s.note}>{item.expenseCount} expenses</Text>
            </View>
          </CardLink>
        ))
      ) : (
        <Text style={s.note}>No matching suppliers.</Text>
      )}
    </Page>
  )
}
