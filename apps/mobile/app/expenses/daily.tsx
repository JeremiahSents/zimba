import Add from "@hugeicons/core-free-icons/Add01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { amber, Big, PersonRow } from "@/components/payroll/ui"
import { compact, Dashboard, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { WeekStrip } from "@/components/shared/week-strip"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import { receiptName, today } from "@/lib/ledger"
import { addDays } from "@/lib/payroll"

export default function DailyLog() {
  const { data } = useWorkspace()
  const [date, setDate] = useState(today())
  const onDay = (d: string) => (e: { date: string }) =>
    e.date.slice(0, 10) === d
  const entries = data.expenses
    .filter((e) => e.source === "expense" && onDay(date)(e))
    .sort((x, y) => x.date.localeCompare(y.date))
  const total = entries.reduce((s, e) => s + e.amount, 0)
  const repeat = data.expenses.find(
    (e) =>
      e.source === "expense" &&
      e.supplierId &&
      onDay(addDays(date, -1))(e) &&
      !entries.some(
        (x) =>
          x.supplierId === e.supplierId && receiptName(x) === receiptName(e)
      )
  )
  const groups = data.projects
    .map((q) => ({
      project: q,
      rows: entries.filter((e) => e.projectId === q.id),
    }))
    .filter((g) => g.rows.length)

  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <Text
              accessibilityRole="button"
              style={p.link}
              onPress={() => router.back()}
            >
              ‹ Back
            </Text>
            <Text style={a.label}>{day(date)}</Text>
          </View>
          <Text style={a.title}>Daily log</Text>
          <WeekStrip
            date={date}
            onChange={setDate}
            marked={(d) => data.expenses.some(onDay(d))}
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
          <Text style={p.small}>
            Logged {date === today() ? "today" : "this day"} · {entries.length}{" "}
            {entries.length === 1 ? "entry" : "entries"}
          </Text>
          <Big value={compact(total)} unit="UGX" />
        </>
      }
    >
      {repeat && data.canRecordExpenses && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(`/expenses/new?repeat=${encodeURIComponent(repeat.id)}`)
          }
          style={[
            p.pill,
            { alignSelf: "flex-start", borderWidth: 1, borderColor: c.line },
          ]}
        >
          <HugeiconsIcon icon={Add} size={16} color={c.green} />
          <Text style={a.label} numberOfLines={1}>
            Repeat yesterday’s {receiptName(repeat).toLowerCase()} ·{" "}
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
      {groups.map(({ project, rows }) => (
        <View key={project.id}>
          <View style={[p.between, { paddingTop: 8 }]}>
            <Text style={[p.small, { fontFamily: "Geist_600SemiBold" }]}>
              {project.name}
            </Text>
            <Text style={p.small}>
              {rows.reduce((s, e) => s + e.amount, 0).toLocaleString("en-US")}
            </Text>
          </View>
          {rows.map((e, i) => {
            const paid = e.paid >= e.amount
            return (
              <PersonRow
                key={e.id}
                name={receiptName(e)}
                detail={[e.supplier, e.enteredBy].filter(Boolean).join(" · ")}
                amount={e.amount.toLocaleString("en-US")}
                note={paid ? "Paid" : e.paid ? "Partial" : "Unpaid"}
                noteColor={paid ? c.green : amber}
                last={i === rows.length - 1}
                onPress={() => router.push(`/expenses/${e.id}`)}
              />
            )
          })}
        </View>
      ))}
    </Dashboard>
  )
}
