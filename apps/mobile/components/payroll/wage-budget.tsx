import { type MobilePayroll, netOf, wageLine } from "@workspace/api/schemas"
import { useMemo, useState } from "react"
import { Text, View } from "react-native"
import { CreateLabourLine } from "@/components/payroll/budget-line-field"
import { Bar, Big, Callout } from "@/components/payroll/ui"
import { compact, health, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"

/** Wages paid this year against each project's labour line, worst first. */
export function WageBudget({ payroll }: { payroll: MobilePayroll }) {
  const { data } = useWorkspace()
  const year = today().slice(0, 4)
  const paid = payroll.payRuns
    .filter((r) => r.status === "paid" && r.periodStart.startsWith(year))
    .reduce((sum, r) => sum + netOf(r), 0)
  // The project whose Labour line is being added.
  const [adding, add] = useState("")
  const { active, withoutLine, projects } = useMemo(() => {
    const active = data.projects.filter((q) => q.status === "active")
    const lines = active.map((project) => ({
      project,
      line: wageLine(payroll, project),
    }))
    return {
      active,
      withoutLine: lines.flatMap((x) => (x.line ? [] : [x.project])),
      projects: lines
        .flatMap(({ project, line }) =>
          line ? [{ project, line, ...health(line) }] : []
        )
        .sort((x, y) => y.pct - x.pct),
    }
  }, [payroll, data.projects])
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
      {!active.length && (
        <Text style={a.copy}>
          Labour budgets show here once a project is under way.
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
      {withoutLine.map((project) => (
        <View key={project.id} style={{ gap: 4, paddingVertical: 8 }}>
          <Text style={a.label}>{project.name}</Text>
          <Text style={p.small}>No labour budget to track wages against</Text>
          {data.canRecordExpenses && (
            <CreateLabourLine
              project={project}
              open={adding === project.id}
              show={(open) => add(open ? project.id : "")}
            />
          )}
        </View>
      ))}
    </>
  )
}
