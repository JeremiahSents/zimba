import { useEffect, useRef, useState } from "react"
import { Pressable, ScrollView, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Search } from "@/components/shared/ui"
import { due, type Receipt } from "@/lib/ledger"

export function useSubmission() {
  const lock = useRef(false)
  const [busy, set] = useState(false)
  const [error, fail] = useState("")
  async function run(task: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    set(true)
    fail("")
    try {
      await task()
    } catch (e) {
      fail(
        e instanceof Error ? e.message : "Check your connection and try again."
      )
    } finally {
      set(false)
      lock.current = false
    }
  }
  return { busy, error, run, fail }
}
const mostChips = 5
const mostUnsearched = 6

/** Picks one item in place: chips for a short list, one that opens below for a long one. */
export function Choice({
  title,
  items,
  value,
  onChange,
}: {
  title: string
  items: { id: string; name: string }[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, show] = useState(false)
  const [query, search] = useState("")
  const itemIds = items.map((i) => i.id).join("\0")
  useEffect(() => {
    void itemIds
    show(false)
    search("")
  }, [itemIds])
  function toggle(next: boolean) {
    show(next)
    search("")
  }
  function pick(id: string) {
    toggle(false)
    if (id !== value) onChange(id)
  }
  if (items.length <= mostChips)
    return (
      <View style={{ gap: 6 }}>
        <Text style={a.label}>{title}</Text>
        {!items.length && <Text style={a.copy}>No options available yet.</Text>}
        <View style={[p.row, { flexWrap: "wrap" }]}>
          {items.map((item) => {
            const selected = item.id === value
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${title}, ${item.name}`}
                accessibilityState={{ selected }}
                onPress={() => pick(item.id)}
                style={[
                  p.pill,
                  {
                    maxWidth: "100%",
                    minHeight: 40,
                    borderWidth: 1,
                    borderColor: selected ? c.green : c.line,
                    backgroundColor: selected ? c.mint : "white",
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[a.label, { color: selected ? c.green : c.ink }]}
                >
                  {item.name}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    )
  const text = query.trim().toLowerCase()
  const found = items.filter((i) => i.name.toLowerCase().includes(text))
  return (
    <View style={{ gap: 6 }}>
      <Text style={a.label}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => toggle(!open)}
        style={[a.field, p.between, open && { borderColor: c.green }]}
      >
        <Text style={[a.copy, { flex: 1, color: value ? c.ink : c.muted }]}>
          {items.find((i) => i.id === value)?.name ??
            `Choose ${title.toLowerCase()}`}
        </Text>
        <Text style={a.copy}>{open ? "⌃" : "⌄"}</Text>
      </Pressable>
      {open && (
        <View
          style={{
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 12,
            padding: 8,
            gap: 4,
          }}
        >
          {items.length > mostUnsearched && (
            <Search
              value={query}
              onChange={search}
              placeholder={`Search ${title.toLowerCase()}`}
            />
          )}
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 280 }}
          >
            {!found.length && (
              <Text style={[a.copy, { padding: 8 }]}>No matches.</Text>
            )}
            {found.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === value }}
                onPress={() => pick(item.id)}
                style={[p.between, { minHeight: 46, paddingHorizontal: 8 }]}
              >
                <Text style={[a.label, { flex: 1 }]}>{item.name}</Text>
                {item.id === value && <Text style={{ color: c.green }}>✓</Text>}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  )
}
export function Due({ row }: { row: Receipt }) {
  const text = due(row)
  return (
    <Text
      style={[
        p.small,
        {
          fontFamily: "Geist-SemiBold",
          color:
            text === "Overdue"
              ? "#ac241c"
              : text === "Settled"
                ? c.green
                : "#a04f09",
        },
      ]}
    >
      {text}
    </Text>
  )
}
export function Info({ name, value }: { name: string; value: string }) {
  return (
    <View style={[p.between, p.rule, { paddingVertical: 12 }]}>
      <Text style={a.copy}>{name}</Text>
      <Text style={[a.label, { textAlign: "right", flex: 1 }]}>{value}</Text>
    </View>
  )
}
