import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Avatar, amber, red, Segmented } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { Action, a, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { WeekStrip } from "@/components/shared/week-strip"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import { today } from "@/lib/ledger"
import { addDays, weekStartOf } from "@/lib/payroll"

type Mark = "2" | "1" | "0"
const marks: { key: Mark; label: string }[] = [
  { key: "2", label: "Full" },
  { key: "1", label: "Half" },
  { key: "0", label: "Off" },
]
const tone = (key: Mark) => (key === "2" ? c.green : key === "1" ? amber : red)

export default function CrewDays() {
  const { data, lastProject } = useWorkspace()
  const payroll = usePayroll()
  const params = useLocalSearchParams<{ project?: string; date?: string }>()
  const projects = data.projects.filter(
    (q) =>
      q.status === "active" &&
      payroll.data?.workers.some((w) => !w.archived && w.projectId === q.id)
  )
  const [projectId, setProject] = useState(
    params.project ??
      (projects.some((q) => q.id === lastProject)
        ? lastProject
        : (projects[0]?.id ?? ""))
  )
  const [date, setDate] = useState(params.date ?? today())
  const crew =
    payroll.data?.workers.filter(
      (w) => !w.archived && w.projectId === projectId && w.startDate <= date
    ) ?? []
  const recorded = (workerId: string) =>
    payroll.data?.attendance.find(
      (x) => x.workerId === workerId && x.date === date
    )
  // Unsaved marks belong to one project and day; switching either starts from what was saved.
  const scope = `${projectId}:${date}`
  const [edits, setEdits] = useState<{
    scope: string
    marks: Record<string, Mark>
  }>({
    scope,
    marks: {},
  })
  const draft = edits.scope === scope ? edits.marks : {}
  const setDraft = (marks: Record<string, Mark>) => setEdits({ scope, marks })
  const mark = (workerId: string): Mark =>
    draft[workerId] ?? (String(recorded(workerId)?.halfDays ?? 2) as Mark)
  const { run, busy, error } = useSubmission()
  if (!data.canRecordExpenses) return <Missing />
  const start = weekStartOf(date)
  const halfDays = crew.reduce((sum, w) => sum + Number(mark(w.id)), 0)
  const wages = crew
    .filter((w) => w.payBasis === "day" || w.payBasis === "task")
    .reduce((sum, w) => sum + (w.rate * Number(mark(w.id))) / 2, 0)
  const paid = payroll.data?.payRuns.some(
    (r) =>
      r.projectId === projectId &&
      r.periodStart === start &&
      r.status === "paid"
  )

  function save() {
    run(async () => {
      await savePayroll(data.slug, {
        action: "attendance",
        date,
        entries: crew.map((w) => ({
          workerId: w.id,
          halfDays: Number(mark(w.id)),
        })),
      })
      await payroll.refresh()
      router.back()
    })
  }

  return (
    <Screen
      title="Crew days"
      back={() => {
        if (!busy) router.back()
      }}
    >
      <View style={{ gap: 14 }}>
        <Choice
          title="Project"
          items={projects}
          value={projectId}
          onChange={setProject}
        />
        <View style={p.between}>
          <Text
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={p.link}
            onPress={() => setDate(addDays(start, -7))}
          >
            ‹ Earlier
          </Text>
          <Text
            accessibilityRole="button"
            style={p.link}
            onPress={() =>
              setDraft(Object.fromEntries(crew.map((w) => [w.id, "2" as Mark])))
            }
          >
            All in
          </Text>
        </View>
        <WeekStrip
          date={date}
          onChange={setDate}
          marked={(d) =>
            Boolean(
              payroll.data?.attendance.some(
                (x) => x.date === d && crew.some((w) => w.id === x.workerId)
              )
            )
          }
        />
        <View style={p.between}>
          <Text style={p.small}>{day(date)}</Text>
          <Text style={p.small}>Full = 1 · Half = 0.5 · Off = unpaid</Text>
        </View>
        {paid && (
          <Text style={[a.copy, { color: amber }]}>
            This week is paid, so its days are locked.
          </Text>
        )}
        {!crew.length && (
          <Text style={a.copy}>No crew on this project on this day.</Text>
        )}
        {crew.map((w) => (
          <View
            key={w.id}
            style={[
              p.row,
              {
                gap: 12,
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderColor: c.line,
              },
            ]}
          >
            <Avatar name={w.name} />
            <View style={{ flex: 1 }}>
              <Text style={a.label} numberOfLines={1}>
                {w.name}
              </Text>
              <Text style={p.small}>{w.trade}</Text>
            </View>
            <View style={{ width: 150 }}>
              <Segmented
                items={marks}
                value={mark(w.id)}
                tone={tone}
                onChange={(key) => {
                  if (!paid) setDraft({ ...draft, [w.id]: key })
                }}
              />
            </View>
          </View>
        ))}
        {error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <View style={a.footer}>
        <View style={p.between}>
          <Text style={a.copy}>{halfDays / 2} days</Text>
          <Text style={[p.title, { fontSize: 18 }]}>
            UGX {wages.toLocaleString("en-US")}
          </Text>
        </View>
        <Action
          label={busy ? "Saving…" : "Save attendance"}
          disabled={busy || !crew.length || paid}
          onPress={save}
        />
      </View>
    </Screen>
  )
}
