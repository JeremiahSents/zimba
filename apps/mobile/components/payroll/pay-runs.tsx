import {
  periodRange,
  salariedWorkers,
  type WagePeriod,
  whoText,
} from "@workspace/api/schemas"
import { router } from "expo-router"
import { useMemo, useState } from "react"
import { Text, View } from "react-native"
import {
  amber,
  PeriodBadge,
  PersonRow,
  RowAction,
  red,
} from "@/components/payroll/ui"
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
  const { data: payroll, periods } = usePayroll()
  const [all, showAll] = useState(false)
  const { due, missed, paid } = useMemo(
    () => ({
      due: periods.filter((w) => w.status === "due"),
      missed: periods.filter((w) => w.status === "missed"),
      paid: periods.filter((w) => w.status === "paid"),
    }),
    [periods]
  )
  const projectNames = useMemo(
    () => new Map(data.projects.map((q) => [q.id, q.name])),
    [data.projects]
  )
  const workers = payroll?.workers ?? []
  const hasSalaried =
    payroll?.canPay && salariedWorkers(payroll, data.projects).length > 0
  const groups = [
    {
      title: "Due",
      rows: due,
      note: dueText,
      color: amber,
    },
    {
      title: "Missed",
      rows: missed,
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
  return (
    <>
      {hasSalaried && (
        <View style={[p.between, { marginBottom: 6 }]}>
          <Text style={[p.small, { flex: 1, fontSize: 13 }]}>
            Monthly staff can be paid without logging days.
          </Text>
          <RowAction
            label="Pay salary"
            hint="Pay a monthly salary"
            onPress={() => router.push("/payroll/salary")}
          />
        </View>
      )}
      {!periods.length && (
        <Text style={a.copy}>
          No pay runs yet. Log crew days and each week’s or month’s wages show
          here. Salaries you record show here too.
        </Text>
      )}
      {groups.map(({ title, rows, note, color }) =>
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
                key={
                  w.run?.id ?? `${w.projectId}:${w.periodType}:${w.periodStart}`
                }
                badge={<PeriodBadge period={w} />}
                name={projectNames.get(w.projectId) ?? "Removed project"}
                detail={`${periodRange(w)} · ${whoText(w, workers)}`}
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
      )}
    </>
  )
}
