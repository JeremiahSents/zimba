import { useRef, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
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
  return (
    <View style={{ gap: 6 }}>
      <Text style={a.label}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => show(true)}
        style={[a.field, p.between]}
      >
        <Text style={[a.copy, { flex: 1, color: value ? c.ink : c.muted }]}>
          {items.find((i) => i.id === value)?.name ??
            `Choose ${title.toLowerCase()}`}
        </Text>
        <Text style={a.copy}>⌄</Text>
      </Pressable>
      {open && (
        <Sheet title={title} close={() => show(false)}>
          {!items.length && (
            <Text style={a.copy}>No options available yet.</Text>
          )}
          {items.map((item) => (
            <Pressable
              style={[p.between, p.rule]}
              key={item.id}
              onPress={() => {
                onChange(item.id)
                show(false)
              }}
            >
              <Text style={[a.label, { flex: 1 }]}>{item.name}</Text>
              {item.id === value && <Text style={{ color: c.green }}>✓</Text>}
            </Pressable>
          ))}
        </Sheet>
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
          fontFamily: "Geist_600SemiBold",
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
