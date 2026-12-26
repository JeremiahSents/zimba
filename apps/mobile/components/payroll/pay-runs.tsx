import { periodRange, type WagePeriod } from "@workspace/api/schemas"
import { useState } from "react"
import { Text, View } from "react-native"
import { amber, PeriodBadge, PersonRow, red } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { dueText } from "@/lib/payroll"

const recent = 5

/** Every project week and month with wages: due, missed, then paid. */
export function PayRuns({
  open,
  busy,
}: {
  open: (period: WagePeriod) => void
  busy: boolean
}) {
  const { data } = useWorkspace()
  const { periods } = usePayroll()
  const [all, showAll] = useState(false)
  const paid = periods.filter((w) => w.status === "paid")
  const groups = [
    {
      title: "Due",
      rows: periods.filter((w) => w.status === "due"),
      note: dueText,
      color: amber,
    },
    {
      title: "Missed",
      rows: periods.filter((w) => w.status === "missed"),
      note: () => "Not paid",
      color: red,
    },
    {
      title: "Paid",
      rows: all ? paid : paid.slice(0, recent),
      note: () => "Paid",
      color: c.green,
    },
  ]
  if (!periods.length)
    return (
      <Text style={a.copy}>
        No pay runs yet. Log crew days, then each week’s or month’s wages show
        here.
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
            key={`${w.projectId}:${w.periodType}:${w.periodStart}`}
            badge={<PeriodBadge period={w} />}
            name={
              data.projects.find((q) => q.id === w.projectId)?.name ??
              "Removed project"
            }
            detail={`${periodRange(w)} · ${w.workers} ${w.workers === 1 ? "worker" : "workers"}`}
            amount={Math.round(w.amount).toLocaleString("en-US")}
            note={note(w)}
            noteColor={color}
            last={i === rows.length - 1}
            onPress={
              title === "Paid" || data.canRecordExpenses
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
