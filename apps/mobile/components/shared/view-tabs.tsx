import type { ReactNode } from "react"
import { Pressable, ScrollView, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"

/** Switches between the views of one tab. `count` marks what is waiting on the user. */
export function ViewTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string; count?: number }[]
  value: T
  onChange: (key: T) => void
}) {
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line, marginTop: -12 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 24 }}
      >
        {items.map(({ key, label, count }) => {
          const selected = key === value
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={count ? `${label}, ${count} waiting` : label}
              onPress={() => onChange(key)}
              style={[
                p.row,
                {
                  gap: 6,
                  minHeight: 46,
                  borderBottomWidth: 2,
                  borderColor: selected ? c.green : "transparent",
                },
              ]}
            >
              <Text style={[a.label, { color: selected ? c.ink : c.muted }]}>
                {label}
              </Text>
              {!!count && (
                <Text
                  style={[
                    a.label,
                    {
                      fontSize: 11,
                      color: "#a04f09",
                      backgroundColor: "#fcf3e5",
                      borderRadius: 9,
                      overflow: "hidden",
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                    },
                  ]}
                >
                  {count}
                </Text>
              )}
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

/** A list heading with an optional total or links on the right. */
export function Heading({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <View style={[p.between, { minHeight: 34 }]}>
      <Text
        accessibilityRole="header"
        style={[a.label, { fontSize: 17, flex: 1 }]}
        numberOfLines={1}
      >
        {title}
      </Text>
      {children}
    </View>
  )
}
