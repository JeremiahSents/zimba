import Clock from "@hugeicons/core-free-icons/Clock01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { Text, View } from "react-native"
import { amber, Bar, Big, Callout } from "@/components/payroll/ui"
import { compact, Dashboard, health, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import {
  addDays,
  labourLine,
  net,
  owed,
  thisWeek,
  weekNumber,
} from "@/lib/payroll"

export default function PayrollBudget() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  if (!payroll.data) return <Missing />
  const week = thisWeek()
  const year = week.slice(0, 4)
  const runs = payroll.data.payRuns
  const paidThisYear = runs
    .filter((r) => r.status === "paid" && r.periodStart.startsWith(year))
    .reduce((s, r) => s + net(r), 0)
  const dueNow = payroll.data.workers
    .filter((w) => !w.archived)
    .reduce(
      (s, w) => s + (payroll.data ? owed(payroll.data, w, week).amount : 0),
      0
    )
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(week, (i - 7) * 7))
  const perWeek = weeks.map((start) =>
    start === week
      ? dueNow
      : runs
          .filter((r) => r.periodStart === start && r.status === "paid")
          .reduce((s, r) => s + net(r), 0)
  )
  const tallest = Math.max(1, ...perWeek)
  const projects = data.projects
    .filter((q) => q.status === "active")
    .map((q) => {
      const lineId =
        runs.find((r) => r.projectId === q.id)?.lineId ?? labourLine(q)?.id
      return { project: q, line: q.lines.find((l) => l.id === lineId) }
    })
    .filter(
      (
        x
      ): x is { project: typeof x.project; line: NonNullable<typeof x.line> } =>
        Boolean(x.line)
    )
  const budget = projects.reduce((s, x) => s + x.line.budget, 0)
  const over = projects.filter((x) => x.line.spent > x.line.budget)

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
            <Text style={a.label}>Payroll budget</Text>
            <View style={{ width: 40 }} />
          </View>
          <Text style={p.small}>Wages paid · all projects · {year}</Text>
          <Big
            value={compact(paidThisYear)}
            unit={budget ? `of ${compact(budget)}` : "UGX"}
          />
          {dueNow > 0 && (
            <View style={[p.row, { gap: 6 }]}>
              <HugeiconsIcon icon={Clock} size={14} color={amber} />
              <Text style={[p.small, { color: amber }]}>
                {compact(dueNow)} due this week
              </Text>
            </View>
          )}
          <View
            accessibilityLabel="Wages per week for the last eight weeks"
            style={[
              p.row,
              { alignItems: "flex-end", height: 96, gap: 6, marginTop: 8 },
            ]}
          >
            {perWeek.map((value, i) => (
              <View
                key={weeks[i]}
                style={{
                  flex: 1,
                  height:
                    `${Math.max(6, (100 * value) / tallest)}%` as `${number}%`,
                  borderRadius: 8,
                  backgroundColor: i === 7 ? c.ink : "#e1e8e7",
                }}
              />
            ))}
          </View>
          <View style={p.between}>
            <Text style={p.small}>Wk {weekNumber(weeks[0] ?? week)}</Text>
            <Text style={p.small}>
              Wk {weekNumber(week)} · {compact(dueNow)}
            </Text>
          </View>
        </>
      }
    >
      <Text style={[p.title, { fontSize: 19 }]}>By project</Text>
      {!projects.length && (
        <Text style={a.copy}>
          Add a budget line named Labour to a project, or run its first pay run,
          to track wages against it.
        </Text>
      )}
      {projects.map(({ project, line }) => {
        const h = health(line)
        return (
          <View key={project.id} style={{ gap: 8, paddingVertical: 10 }}>
            <View style={p.between}>
              <Text style={[a.label, { flex: 1 }]} numberOfLines={1}>
                {project.name}
              </Text>
              <Text style={[p.small, { fontVariant: ["tabular-nums"] }]}>
                {compact(line.spent)} / {compact(line.budget)}
              </Text>
            </View>
            <Bar pct={h.pct} color={h.color} />
          </View>
        )
      })}
      {over.map(({ project, line }) => (
        <Callout
          key={project.id}
          tone="red"
          title={`${project.name} is ${compact(line.spent - line.budget)} over on ${line.name.toLowerCase()}.`}
        >
          Raise the line or move crew before the next pay run.
        </Callout>
      ))}
    </Dashboard>
  )
}
