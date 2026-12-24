import { router } from "expo-router"
import { Text, View } from "react-native"
import { PersonRow, red } from "@/components/payroll/ui"
import { compact } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import {
  daysText,
  type MobilePayroll,
  owed,
  thisWeek,
  unitOf,
} from "@/lib/payroll"

/** Workers grouped by project, with what each has earned this week. */
export function CrewList({ payroll }: { payroll: MobilePayroll }) {
  const { data } = useWorkspace()
  const week = thisWeek()
  const groups = data.projects
    .map((project) => ({
      project,
      rows: payroll.workers
        .filter((w) => !w.archived && w.projectId === project.id)
        .map((worker) => ({ worker, ...owed(payroll, worker, week) })),
    }))
    .filter((g) => g.rows.length)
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
          detail={`${worker.trade} · ${compact(worker.rate)}/${unitOf(worker.payBasis)}`}
          amount={amount.toLocaleString("en-US")}
          note={
            worker.payBasis === "month"
              ? "Monthly"
              : worker.payBasis === "week"
                ? "Weekly"
                : halfDays
                  ? daysText(halfDays)
                  : "No days"
          }
          noteColor={halfDays ? c.muted : red}
          last={i === rows.length - 1}
          onPress={() => router.push(`/payroll/worker/${worker.id}`)}
        />
      ))}
    </View>
  ))
}
