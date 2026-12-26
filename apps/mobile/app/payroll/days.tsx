import {
  addDays,
  earned,
  isDayPaid,
  type PayrollWorker,
  paidLinesOf,
  rateLabel,
  weekStartOf,
} from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useMemo, useState } from "react"
import { Alert, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Avatar, amber, red, Segmented } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { Action, a, Screen } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { colors as c, Missing } from "@/components/shared/ui"
import { WeekStrip } from "@/components/shared/week-strip"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import { today } from "@/lib/ledger"

type Mark = "2" | "1" | "0"
const marks: { key: Mark; label: string }[] = [
  { key: "2", label: "Full" },
  { key: "1", label: "Half" },
  { key: "0", label: "Off" },
]
const tone = (key: Mark) => (key === "2" ? c.green : key === "1" ? amber : red)
const states = {
  paid: { text: "Paid, so this day is locked", color: c.muted },
  unsaved: { text: "Not saved yet", color: amber },
  saved: { text: "Saved", color: c.green },
  empty: { text: "Not logged", color: c.muted },
}
const keyOf = (date: string, workerId: string) => `${date}:${workerId}`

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
  // Marks not saved yet, kept while moving between days and projects.
  const [edits, setEdits] = useState<Record<string, Mark>>({})
  const { run, busy, error } = useSubmission()
  const attendance = payroll.data?.attendance
  const payRuns = payroll.data?.payRuns
  const saved = useMemo(
    () =>
      new Map(
        attendance?.map((x) => [
          keyOf(x.date, x.workerId),
          String(x.halfDays) as Mark,
        ])
      ),
    [attendance]
  )
  const paid = useMemo(() => paidLinesOf(payRuns ?? []), [payRuns])
  if (!data.canRecordExpenses || !payroll.data) return <Missing />

  const { since, workers } = payroll.data
  const isUnsaved = (key: string) =>
    edits[key] !== undefined && edits[key] !== saved.get(key)
  const crew = workers.filter(
    (w) => !w.archived && w.projectId === projectId && w.startDate <= date
  )
  const rows = crew.map((worker) => {
    const key = keyOf(date, worker.id)
    const locked = isDayPaid(worker, date, paid)
    const unsaved = !locked && isUnsaved(key)
    const mark = unsaved ? edits[key] : saved.get(key)
    const state: keyof typeof states = locked
      ? "paid"
      : unsaved
        ? "unsaved"
        : mark
          ? "saved"
          : "empty"
    return { worker, mark, state }
  })
  const unsaved = rows.filter((r) => r.state === "unsaved")
  const open = rows.filter((r) => r.state !== "paid")
  const halfDays = rows.reduce((sum, r) => sum + Number(r.mark ?? 0), 0)
  const wages = rows.reduce(
    (sum, r) => sum + earned(r.worker, Number(r.mark ?? 0)),
    0
  )
  const start = weekStartOf(date)

  const set = (chosen: PayrollWorker[], mark: Mark) =>
    setEdits((current) => ({
      ...current,
      ...Object.fromEntries(chosen.map((w) => [keyOf(date, w.id), mark])),
    }))

  function leave() {
    if (busy) return
    if (!Object.keys(edits).some(isUnsaved)) return router.back()
    Alert.alert(
      "Leave without saving?",
      "Days marked “Not saved yet” will be lost.",
      [
        { text: "Stay", style: "cancel" },
        { text: "Leave", style: "destructive", onPress: router.back },
      ]
    )
  }

  function save() {
    run(async () => {
      await savePayroll(data.slug, {
        action: "attendance",
        date,
        entries: unsaved.map((r) => ({
          workerId: r.worker.id,
          halfDays: Number(r.mark),
        })),
      })
      await payroll.refresh()
    })
  }

  return (
    <Screen title="Crew days" back={leave}>
      <View style={{ gap: 14 }}>
        <Choice
          title="Project"
          items={projects}
          value={projectId}
          onChange={setProject}
        />
        <DateField
          label="Day"
          value={date}
          min={since}
          max={today()}
          onChange={setDate}
        />
        <WeekStrip
          date={date}
          onChange={setDate}
          marked={(d) =>
            crew.some((w) => isUnsaved(keyOf(d, w.id)))
              ? "unsaved"
              : crew.some((w) => saved.has(keyOf(d, w.id)))
          }
        />
        <View style={p.between}>
          <Text
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={[p.link, { opacity: start > since ? 1 : 0.3 }]}
            disabled={start <= since}
            onPress={() => setDate(addDays(start, -7))}
          >
            ‹ Earlier
          </Text>
          {open.length > 0 && (
            <Text
              accessibilityRole="button"
              style={p.link}
              onPress={() =>
                set(
                  open.map((r) => r.worker),
                  "2"
                )
              }
            >
              Mark all full
            </Text>
          )}
        </View>
        {!crew.length && (
          <Text style={a.copy}>No crew on this project on this day.</Text>
        )}
        {rows.map(({ worker, mark, state }) => (
          <View
            key={worker.id}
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
            <Avatar name={worker.name} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={a.label} numberOfLines={1}>
                {worker.name}
              </Text>
              <Text style={p.small} numberOfLines={2}>
                {rateLabel(worker)}
              </Text>
              <Text
                style={[
                  p.small,
                  {
                    fontFamily: "Geist-SemiBold",
                    color: states[state].color,
                  },
                ]}
              >
                {states[state].text}
              </Text>
            </View>
            <View style={{ width: 168 }}>
              <Segmented
                items={marks}
                value={mark}
                tone={tone}
                disabled={state === "paid"}
                onChange={(key) => set([worker], key)}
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
          <Text style={a.copy}>
            {day(date)} · {halfDays / 2} {halfDays === 2 ? "day" : "days"}
          </Text>
          <Text style={[p.title, { fontSize: 18 }]}>
            UGX {Math.round(wages).toLocaleString("en-US")}
          </Text>
        </View>
        <Action
          label={
            busy
              ? "Saving…"
              : unsaved.length
                ? `Save ${unsaved.length} ${unsaved.length === 1 ? "change" : "changes"}`
                : "No changes to save"
          }
          disabled={busy || !unsaved.length}
          onPress={save}
        />
      </View>
    </Screen>
  )
}
