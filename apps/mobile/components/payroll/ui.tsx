import { type PayPeriod, periodName } from "@workspace/api/schemas"
import type { ReactNode } from "react"
import { Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { Photo } from "@/components/shared/photo"
import { colors as c } from "@/components/shared/ui"
import { initials } from "@/lib/payroll"

export const red = "#ac241c"
export const amber = "#a04f09"

export function Avatar({
  name,
  text,
  image = null,
}: {
  name: string
  text?: string
  image?: string | null
}) {
  return (
    <View
      style={[
        p.circle,
        { width: 44, height: 44, borderRadius: 12, overflow: "hidden" },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text style={[a.label, { color: c.muted }]}>
        {text ?? initials(name)}
      </Text>
      <Photo uri={image} />
    </View>
  )
}

/** A list row: avatar, name and detail on the left, amount and note on the right. */
export function PersonRow({
  name,
  avatar,
  image,
  badge,
  detail,
  amount,
  note,
  noteColor = c.muted,
  onPress,
  last = false,
}: {
  name: string
  avatar?: string
  image?: string | null
  badge?: ReactNode
  detail: string
  amount?: string
  note?: string
  noteColor?: string
  onPress?: () => void
  last?: boolean
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        p.row,
        {
          gap: 12,
          paddingVertical: 12,
          borderBottomWidth: last ? 0 : 1,
          borderColor: c.line,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Avatar name={name} text={avatar} image={image} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[a.label, { fontSize: 15 }]} numberOfLines={1}>
          {name}
        </Text>
        {badge}
        <Text style={[p.small, { fontSize: 13 }]} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {(amount || note) && (
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          {amount && (
            <Text
              style={[a.label, { fontSize: 15, fontVariant: ["tabular-nums"] }]}
            >
              {amount}
            </Text>
          )}
          {note && (
            <Text
              style={[
                p.small,
                { fontFamily: "Geist_600SemiBold", color: noteColor },
              ]}
            >
              {note}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  )
}

/** Equal-width options in a soft track, one selected. */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  tone,
  disabled = false,
}: {
  items: { key: T; label: string }[]
  /** Undefined until something is chosen. */
  value: T | undefined
  onChange: (key: T) => void
  tone?: (key: T) => string
  disabled?: boolean
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        p.row,
        {
          backgroundColor: c.soft,
          borderRadius: 24,
          padding: 4,
          gap: 2,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {items.map((item) => {
        const selected = item.key === value
        const fill = selected ? (tone?.(item.key) ?? "white") : "transparent"
        const solid = selected && tone !== undefined
        return (
          <Pressable
            key={item.key}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(item.key)}
            style={{
              flex: 1,
              minHeight: 36,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 6,
              backgroundColor: fill,
            }}
          >
            <Text
              numberOfLines={1}
              style={[
                a.label,
                {
                  fontSize: 13,
                  color: solid ? "white" : selected ? c.ink : c.muted,
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A small button that acts on the row above it. */
export function RowAction({
  label,
  hint,
  disabled,
  onPress,
}: {
  label: string
  hint: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        p.pill,
        {
          minHeight: 40,
          borderWidth: 1,
          borderColor: c.line,
          opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text style={[a.label, { fontSize: 13 }]}>{label}</Text>
    </Pressable>
  )
}

/** "Week 51" or "Dec 2026", in a colour per kind so the two don't blur. */
export function PeriodBadge({ period }: { period: PayPeriod }) {
  const monthly = period.periodType === "monthly"
  return (
    <Text
      style={[
        a.label,
        {
          alignSelf: "flex-start",
          fontSize: 12,
          overflow: "hidden",
          borderRadius: 9,
          paddingHorizontal: 8,
          paddingVertical: 3,
          color: monthly ? "#1d4f91" : c.ink,
          backgroundColor: monthly ? "#e8f0fb" : c.soft,
        },
      ]}
    >
      {periodName(period)}
    </Text>
  )
}

export function Callout({
  tone = "green",
  title,
  children,
}: {
  tone?: "green" | "red"
  title: string
  children?: ReactNode
}) {
  const [bg, fg] = tone === "red" ? ["#fcecea", red] : [c.mint, c.ink]
  return (
    <View style={{ backgroundColor: bg, borderRadius: 14, padding: 14 }}>
      <Text style={[a.copy, { color: c.muted }]}>
        <Text style={[a.label, { color: fg }]}>{title} </Text>
        {children}
      </Text>
    </View>
  )
}

export function Big({ value, unit }: { value: string; unit?: string }) {
  return (
    <Text style={p.num} accessibilityLabel={unit ? `${value} ${unit}` : value}>
      {value}
      {unit && (
        <Text style={[p.unit, { fontSize: 14, letterSpacing: 0 }]}>
          {" "}
          {unit}
        </Text>
      )}
    </Text>
  )
}

export function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <View style={{ height: 7, backgroundColor: c.soft, borderRadius: 8 }}>
      <View
        style={{
          height: 7,
          borderRadius: 8,
          backgroundColor: color,
          width: `${Math.max(0, Math.min(100, pct))}%` as `${number}%`,
        }}
      />
    </View>
  )
}
