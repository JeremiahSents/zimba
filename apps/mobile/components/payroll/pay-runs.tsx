import {
  periodRange,
  salariedWorkers,
  type WagePeriod,
  whoText,
} from "@workspace/api/schemas"
import { useState } from "react"
import { Text, View } from "react-native"
import { SalarySheet } from "@/components/payroll/salary-sheet"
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
  const [paying, pay] = useState(false)
  const [all, showAll] = useState(false)
  const paid = periods.filter((w) => w.status === "paid")
  const workers = payroll?.workers ?? []
  const salaried = payroll?.canPay
    ? salariedWorkers(payroll, data.projects)
    : []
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
  return (
    <>
      {salaried.length > 0 && (
        <View style={[p.between, { marginBottom: 6 }]}>
          <Text style={[p.small, { flex: 1, fontSize: 13 }]}>
            Monthly staff can be paid without logging days.
          </Text>
          <RowAction
            label="Pay salary"
            hint="Pay a monthly salary"
            onPress={() => pay(true)}
          />
        </View>
      )}
      {paying && <SalarySheet workers={salaried} close={() => pay(false)} />}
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
                name={
                  data.projects.find((q) => q.id === w.projectId)?.name ??
                  "Removed project"
                }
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
