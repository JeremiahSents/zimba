import Add from "@hugeicons/core-free-icons/Add01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { addDays } from "@workspace/api/schemas"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { WeekStrip } from "@/components/shared/week-strip"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import { groupRows, type Receipt, receiptName, today } from "@/lib/ledger"
import { ExpenseRow } from "./bills"

export function ByDay({ rows }: { rows: Receipt[] }) {
  const { data } = useWorkspace()
  const [date, setDate] = useState(today())
  const recorded = rows.filter((e) => e.source === "expense")
  const onDay = (d: string) => recorded.filter((e) => e.date.slice(0, 10) === d)
  const entries = onDay(date).sort((x, y) => x.date.localeCompare(y.date))
  const repeat = onDay(addDays(date, -1)).find(
    (e) =>
      e.supplierId &&
      !entries.some(
        (x) =>
          x.supplierId === e.supplierId && receiptName(x) === receiptName(e)
      )
  )
  const projects = groupRows(entries, (e) => e.projectName)
  const total = (items: Receipt[]) =>
    items.reduce((sum, e) => sum + e.amount, 0).toLocaleString("en-US")
  return (
    <>
      <WeekStrip
        date={date}
        onChange={setDate}
        marked={(d) => onDay(d).length > 0}
      />
      <View style={p.between}>
        <Text
          accessibilityRole="button"
          style={p.link}
          onPress={() => setDate(addDays(date, -7))}
        >
          ‹ Earlier week
        </Text>
        {date !== today() && (
          <Text
            accessibilityRole="button"
            style={p.link}
            onPress={() => setDate(today())}
          >
            Today
          </Text>
        )}
      </View>
      <Heading title={date === today() ? "Today" : day(date)}>
        <Text style={[a.label, { color: c.green }]}>{total(entries)}</Text>
      </Heading>
      {repeat && data.canRecordExpenses && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(`/expenses/new?repeat=${encodeURIComponent(repeat.id)}`)
          }
          style={[
            p.pill,
            {
              alignSelf: "flex-start",
              maxWidth: "100%",
              borderWidth: 1,
              borderColor: c.line,
            },
          ]}
        >
          <HugeiconsIcon icon={Add} size={16} color={c.green} />
          <Text style={[a.label, { flexShrink: 1 }]} numberOfLines={1}>
            Repeat {receiptName(repeat).toLowerCase()} from the day before ·{" "}
            {repeat.amount.toLocaleString("en-US")}
          </Text>
        </Pressable>
      )}
      {!entries.length && (
        <Text style={a.copy}>
          Nothing logged for this day. Use the + button to add an expense as it
          happens.
        </Text>
      )}
      {Array.from(projects, ([project, items]) => (
        <View key={project}>
          <View style={[p.between, { paddingTop: 4 }]}>
            <Text style={[p.small, { fontFamily: "Geist_600SemiBold" }]}>
              {project}
            </Text>
            <Text style={p.small}>{total(items)}</Text>
          </View>
          {items.map((e, i) => (
            <ExpenseRow
              key={e.id}
              row={e}
              detail={[e.supplier, e.enteredBy].filter(Boolean).join(" · ")}
              last={i === items.length - 1}
            />
          ))}
        </View>
      ))}
    </>
  )
}
