import { useState } from "react"
import { Text, View } from "react-native"
import { amber, PersonRow, red } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { dueText, type PayWeek, weekLabel, weekNumber } from "@/lib/payroll"

const recent = 5

/** Every project week with wages: due, missed, then paid. */
export function PayRuns({
  open,
  busy,
}: {
  open: (week: PayWeek) => void
  busy: boolean
}) {
  const { data } = useWorkspace()
  const { weeks } = usePayroll()
  const [all, showAll] = useState(false)
  const paid = weeks.filter((w) => w.status === "paid")
  const groups = [
    {
      title: "This week",
      rows: weeks.filter((w) => w.status === "due"),
      note: dueText(),
      color: amber,
    },
    {
      title: "Missed",
      rows: weeks.filter((w) => w.status === "missed"),
      note: "Not paid",
      color: red,
    },
    {
      title: "Paid",
      rows: all ? paid : paid.slice(0, recent),
      note: "Paid",
      color: c.green,
    },
  ]
  if (!weeks.length)
    return (
      <Text style={a.copy}>
        No pay runs yet. Log crew days and the week’s wages show here.
      </Text>
    )
  return groups.map(({ title, rows, note, color }) =>
    rows.length ? (
      <View key={title} style={{ marginBottom: 10 }}>
        <Heading title={title}>
          {title === "Paid" && paid.length > recent && (
            <Text
              accessibilityRole="button"
              style={p.link}
              onPress={() => showAll(!all)}
            >
              {all ? "Show fewer" : `See all ${paid.length}`}
            </Text>
          )}
        </Heading>
        {rows.map((w, i) => (
          <PersonRow
            key={`${w.projectId}:${w.start}`}
            avatar={String(weekNumber(w.start))}
            name={
              data.projects.find((q) => q.id === w.projectId)?.name ??
              "Removed project"
            }
            detail={`${weekLabel(w.start)} · ${w.workers} ${w.workers === 1 ? "worker" : "workers"}`}
            amount={w.amount.toLocaleString("en-US")}
            note={note}
            noteColor={color}
            last={i === rows.length - 1}
            onPress={
              w.run || data.canRecordExpenses
                ? () => {
                    if (!busy) open(w)
                  }
                : undefined
            }
          />
        ))}
      </View>
    ) : null
  )
}
