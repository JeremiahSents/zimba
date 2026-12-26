import { monthStartOf } from "@workspace/api/schemas"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { monthWeeks } from "@/lib/calendar"
import { day } from "@/lib/format"
import { today } from "@/lib/ledger"

type Limits = { min?: string; max?: string }

const monthName = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** A form field that shows a date and opens a calendar below it to change it. */
export function DateField({
  label,
  value,
  onChange,
  ...limits
}: Limits & {
  label: string
  value: string
  onChange: (date: string) => void
}) {
  const [open, show] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      <Text style={a.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${day(value)}`}
        accessibilityState={{ expanded: open }}
        onPress={() => show(!open)}
        style={[a.field, p.between, open && { borderColor: c.green }]}
      >
        <Text style={[a.copy, { flex: 1, color: c.ink }]}>{day(value)}</Text>
        <Text style={a.copy}>{open ? "⌃" : "⌄"}</Text>
      </Pressable>
      {open && (
        <Calendar
          value={value}
          onPick={(date) => {
            onChange(date)
            show(false)
          }}
          {...limits}
        />
      )}
    </View>
  )
}

function Calendar({
  value,
  min,
  max,
  onPick,
}: Limits & {
  value: string
  onPick: (date: string) => void
}) {
  const [month, setMonth] = useState(() => monthStartOf(value))
  const allowed = (date: string) =>
    (!min || date >= min) && (!max || date <= max)
  const now = today()
  const step = (label: string, name: string, months: number) => {
    const target = monthStartOf(month, months)
    const disabled =
      months < 0
        ? Boolean(min) && target < monthStartOf(min ?? "")
        : Boolean(max) && target > monthStartOf(max ?? "")
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setMonth(target)}
        style={[p.circle, { opacity: disabled ? 0.3 : 1 }]}
      >
        <Text style={[a.label, { fontSize: 18 }]}>{label}</Text>
      </Pressable>
    )
  }
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: c.line,
        borderRadius: 12,
        padding: 12,
        gap: 12,
      }}
    >
      <View style={[p.row, { gap: 6 }]}>
        {step("«", "Previous year", -12)}
        {step("‹", "Previous month", -1)}
        <Text
          accessibilityLiveRegion="polite"
          style={[a.label, { flex: 1, textAlign: "center", fontSize: 16 }]}
        >
          {monthName.format(new Date(month))}
        </Text>
        {step("›", "Next month", 1)}
        {step("»", "Next year", 12)}
      </View>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row" }} accessibilityElementsHidden>
          {weekdays.map((name) => (
            <Text
              key={name}
              style={[p.small, { flex: 1, textAlign: "center" }]}
            >
              {name}
            </Text>
          ))}
        </View>
        {monthWeeks(month).map((week) => (
          <View key={week.find(Boolean)} style={{ flexDirection: "row" }}>
            {week.map((date, i) => {
              if (!date) return <View key={weekdays[i]} style={{ flex: 1 }} />
              const selected = date === value
              const disabled = !allowed(date)
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={day(date)}
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => onPick(date)}
                  style={{
                    flex: 1,
                    minHeight: 46,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 23,
                    backgroundColor: selected ? c.green : "transparent",
                    opacity: disabled ? 0.3 : 1,
                  }}
                >
                  <Text
                    style={[
                      a.label,
                      {
                        fontSize: 16,
                        color: selected
                          ? "white"
                          : date === now
                            ? c.green
                            : c.ink,
                      },
                    ]}
                  >
                    {Number(date.slice(8))}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
      {allowed(now) && (
        <Action quiet label="Today" onPress={() => onPick(now)} />
      )}
    </View>
  )
}
