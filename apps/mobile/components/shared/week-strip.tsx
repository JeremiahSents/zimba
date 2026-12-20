import { Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { day } from "@/lib/format"
import { today } from "@/lib/ledger"
import { addDays, weekStartOf } from "@/lib/payroll"

const weekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
})

/** Monday to Sunday around `date`; future days are disabled, dots mark days with entries. */
export function WeekStrip({
  date,
  onChange,
  marked,
}: {
  date: string
  onChange: (date: string) => void
  marked: (date: string) => boolean
}) {
  const start = weekStartOf(date)
  return (
    <View style={[p.row, { gap: 4 }]}>
      {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => {
        const selected = d === date
        const future = d > today()
        return (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: future }}
            accessibilityLabel={day(d)}
            disabled={future}
            onPress={() => onChange(d)}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 2,
              paddingVertical: 10,
              borderRadius: 24,
              backgroundColor: selected ? c.ink : "transparent",
              opacity: future ? 0.35 : 1,
            }}
          >
            <Text style={[p.small, selected && { color: "white" }]}>
              {weekday.format(new Date(`${d}T00:00:00Z`))}
            </Text>
            <Text
              style={[
                a.label,
                { fontSize: 16 },
                selected && { color: "white" },
              ]}
            >
              {Number(d.slice(8))}
            </Text>
            <View
              style={{
                width: 4,
                height: 4,
                borderRadius: 2,
                backgroundColor: marked(d)
                  ? selected
                    ? "white"
                    : c.green
                  : "transparent",
              }}
            />
          </Pressable>
        )
      })}
    </View>
  )
}
