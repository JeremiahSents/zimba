import { useState } from "react"
import { Text, View } from "react-native"
import { colors, Page, Search, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"
export default function Team() {
  const [query, setQuery] = useState("")
  const {
    data: { members },
  } = useWorkspace()
  const items = members.filter((item) =>
    [item.name, label(item.role)].some((field) =>
      field.toLowerCase().includes(query.trim().toLowerCase())
    )
  )
  return (
    <Page title="Team" tab>
      <Search
        value={query}
        onChange={setQuery}
        placeholder="Search by name or role"
      />
      {items.length ? (
        items.map((item) => (
          <View
            key={item.id}
            style={[s.card, s.row, { justifyContent: "flex-start" }]}
          >
            <Text
              style={[
                s.body,
                {
                  color: colors.green,
                  backgroundColor: colors.mint,
                  padding: 12,
                  borderRadius: 24,
                  overflow: "hidden",
                },
              ]}
            >
              {item.name
                .split(" ")
                .map((word) => word[0])
                .join("")}
            </Text>
            <View>
              <Text style={s.body}>{item.name}</Text>
              <Text style={s.note}>{label(item.role)}</Text>
            </View>
          </View>
        ))
      ) : (
        <Text style={s.note}>No matching members.</Text>
      )}
    </Page>
  )
}
