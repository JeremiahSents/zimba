import {
  daysText,
  type MobilePayroll,
  owed,
  rateLabel,
} from "@workspace/api/schemas"
import { router } from "expo-router"
import { useMemo } from "react"
import { Text, View } from "react-native"
import { PersonRow, red } from "@/components/payroll/ui"
import { compact } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { currentPeriod } from "@/lib/payroll"

/** Workers grouped by project, with what each is owed this week or month. */
export function CrewList({ payroll }: { payroll: MobilePayroll }) {
  const { data } = useWorkspace()
  const groups = useMemo(
    () =>
      data.projects
        .map((project) => ({
          project,
          rows: payroll.workers
            .filter((w) => !w.archived && w.projectId === project.id)
            .map((worker) => ({
              worker,
              ...owed(payroll, worker, currentPeriod(worker)),
            })),
        }))
        .filter((g) => g.rows.length),
    [payroll, data.projects]
  )
  if (!groups.length)
    return (
      <View style={{ gap: 8 }}>
        <Text style={a.label}>No crew yet</Text>
        <Text style={a.copy}>
          Add the workers you pay on site. They don’t need an account: you log
          their days and Zimba works out what you owe.
        </Text>
      </View>
    )
  return groups.map(({ project, rows }) => (
    <View key={project.id}>
      <Heading title={`${project.name} · ${rows.length}`}>
        <Text style={[a.label, { color: c.green }]}>
          {compact(rows.reduce((s, r) => s + r.amount, 0))}
        </Text>
      </Heading>
      {rows.map(({ worker, halfDays, amount }, i) => (
        <PersonRow
          key={worker.id}
          name={worker.name}
          detail={`${worker.trade} · ${rateLabel(worker)}`}
          amount={Math.round(amount).toLocaleString("en-US")}
          note={halfDays ? daysText(halfDays) : "No days"}
          noteColor={halfDays ? c.muted : red}
          last={i === rows.length - 1}
          onPress={() => router.push(`/payroll/worker/${worker.id}`)}
        />
      ))}
    </View>
  ))
}
