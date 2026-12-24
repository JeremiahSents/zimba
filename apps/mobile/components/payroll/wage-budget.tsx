import { Text, View } from "react-native"
import { Bar, Big, Callout } from "@/components/payroll/ui"
import { compact, health, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import {
  labourLine,
  type MobilePayroll,
  net,
  type PayRun,
  thisWeek,
} from "@/lib/payroll"

/** Wages paid this year against each project's labour line, worst first. */
export function WageBudget({ payroll }: { payroll: MobilePayroll }) {
  const { data } = useWorkspace()
  const year = thisWeek().slice(0, 4)
  const paid = payroll.payRuns
    .filter((r) => r.status === "paid" && r.periodStart.startsWith(year))
    .reduce((sum: number, r: PayRun) => sum + net(r), 0)
  const projects = data.projects
    .filter((q) => q.status === "active")
    .flatMap((project) => {
      const lineId =
        payroll.payRuns.find((r) => r.projectId === project.id)?.lineId ??
        labourLine(project)?.id
      const line = project.lines.find((l) => l.id === lineId)
      return line ? [{ project, line, ...health(line) }] : []
    })
    .sort((x, y) => y.pct - x.pct)
  const budget = projects.reduce((sum, x) => sum + x.line.budget, 0)
  return (
    <>
      <View style={{ gap: 2 }}>
        <Text style={p.small}>Wages paid in {year}</Text>
        <Big
          value={compact(paid)}
          unit={budget ? `UGX · labour budget ${compact(budget)}` : "UGX"}
        />
      </View>
      {projects
        .filter(({ line }) => line.spent > line.budget)
        .map(({ project, line }) => (
          <Callout
            key={project.id}
            tone="red"
            title={`${project.name} is ${compact(line.spent - line.budget)} over on ${line.name.toLowerCase()}.`}
          >
            Raise the line or move crew before the next pay run.
          </Callout>
        ))}
      <Heading title="By project" />
      {!projects.length && (
        <Text style={a.copy}>
          Add a budget line named Labour to a project, or run its first pay run,
          to track wages against it.
        </Text>
      )}
      {projects.map(({ project, line, pct, color }) => (
        <View key={project.id} style={{ gap: 8, paddingVertical: 8 }}>
          <View style={p.between}>
            <Text style={[a.label, { flex: 1 }]} numberOfLines={1}>
              {project.name}
            </Text>
            <Text style={[p.small, { fontVariant: ["tabular-nums"] }]}>
              {compact(line.spent)} / {compact(line.budget)}
            </Text>
          </View>
          <Bar pct={pct} color={color} />
        </View>
      ))}
    </>
  )
}
