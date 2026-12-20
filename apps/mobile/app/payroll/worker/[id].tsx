import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Call from "@hugeicons/core-free-icons/Call02Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, useLocalSearchParams } from "expo-router"
import { Alert, Linking, Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { Avatar, amber, Big, PersonRow } from "@/components/payroll/ui"
import { compact, Dashboard, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label } from "@/lib/format"
import {
  daysText,
  owed,
  thisWeek,
  unitOf,
  weekLabel,
  weekNumber,
} from "@/lib/payroll"

export default function WorkerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const { run, busy, error } = useSubmission()
  const worker = payroll.data?.workers.find((w) => w.id === id)
  if (!payroll.data || !worker) return <Missing />
  const project = data.projects.find((q) => q.id === worker.projectId)
  const week = thisWeek()
  const current = owed(payroll.data, worker, week)
  const history = payroll.data.payRuns
    .map((r) => ({ run: r, line: r.lines.find((l) => l.workerId === id) }))
    .filter((x): x is { run: typeof x.run; line: NonNullable<typeof x.line> } =>
      Boolean(x.line)
    )
  const year = week.slice(0, 4)
  const paidThisYear = history.filter(
    (x) => x.run.status === "paid" && x.run.periodStart.startsWith(year)
  )
  const paidTotal = paidThisYear.reduce(
    (s, x) => s + x.line.gross - x.line.advance,
    0
  )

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
            {data.canRecordExpenses && !worker.archived && (
              <Text
                accessibilityRole="button"
                style={p.link}
                onPress={() =>
                  router.push(`/payroll/worker/edit?id=${worker.id}`)
                }
              >
                Edit
              </Text>
            )}
          </View>
          <View style={p.between}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  p.title,
                  { color: c.muted, fontFamily: "Geist_400Regular" },
                ]}
              >
                {worker.trade}
              </Text>
              <Text style={p.title}>{worker.name}</Text>
              <Text style={p.small}>
                {project?.name} · since {day(worker.startDate)}
                {worker.archived ? " · removed from crew" : ""}
              </Text>
            </View>
            <Avatar name={worker.name} />
          </View>
          <View style={[p.between, { alignItems: "flex-end" }]}>
            <View>
              <Text style={p.small}>
                Owed this week
                {worker.payBasis === "day" || worker.payBasis === "task"
                  ? ` · ${daysText(current.halfDays)}`
                  : ""}
              </Text>
              <Big value={current.amount.toLocaleString("en-US")} />
            </View>
            <View
              style={{
                backgroundColor: "white",
                borderRadius: 12,
                padding: 10,
              }}
            >
              <Text style={p.small}>Paid in {year}</Text>
              <Text style={a.label}>
                {compact(paidTotal)} · {paidThisYear.length} weeks
              </Text>
            </View>
          </View>
          <Text style={p.small}>
            {worker.rate.toLocaleString("en-US")} per {unitOf(worker.payBasis)}{" "}
            · paid weekly
          </Text>
          <View style={[p.row, { gap: 10 }]}>
            {worker.phone && (
              <Pressable
                accessibilityRole="button"
                onPress={() => Linking.openURL(`tel:${worker.phone}`)}
                style={[p.pill, { flex: 1, minHeight: 48 }]}
              >
                <HugeiconsIcon icon={Call} size={18} color={c.ink} />
                <Text style={a.label}>Call</Text>
              </Pressable>
            )}
            {data.canRecordExpenses && !worker.archived && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push(
                    `/payroll/days?project=${encodeURIComponent(worker.projectId)}`
                  )
                }
                style={[p.pill, { flex: 1, minHeight: 48 }]}
              >
                <HugeiconsIcon icon={Calendar} size={18} color={c.ink} />
                <Text style={a.label}>Log days</Text>
              </Pressable>
            )}
          </View>
        </>
      }
    >
      <Text style={[p.title, { fontSize: 19 }]}>Payments</Text>
      {!history.length && (
        <Text style={a.copy}>
          No pay runs yet. Wages show here once a week is paid.
        </Text>
      )}
      {history.map(({ run: r, line }, i) => (
        <PersonRow
          key={r.id}
          avatar={String(weekNumber(r.periodStart))}
          name={`Week ${weekNumber(r.periodStart)} · ${weekLabel(r.periodStart)}`}
          detail={
            r.status === "paid"
              ? [label(r.method ?? ""), r.reference].filter(Boolean).join(" · ")
              : line.payBasis === "day" || line.payBasis === "task"
                ? daysText(line.halfDays)
                : "Fixed pay"
          }
          amount={(line.gross - line.advance).toLocaleString("en-US")}
          note={
            r.status === "paid"
              ? line.advance
                ? `Paid · −${line.advance.toLocaleString("en-US")} advance`
                : "Paid"
              : "Not paid"
          }
          noteColor={r.status === "paid" ? c.green : amber}
          last={i === history.length - 1}
          onPress={() => router.push(`/payroll/run/${r.id}`)}
        />
      ))}
      {error ? <Text style={a.error}>{error}</Text> : null}
      {data.canRecordExpenses && !worker.archived && (
        <Text
          accessibilityRole="button"
          style={[p.link, { color: "#ac241c", marginTop: 16 }]}
          disabled={busy}
          onPress={() =>
            Alert.alert(
              `Remove ${worker.name} from the crew?`,
              "Their past days and payments stay on record.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Remove",
                  style: "destructive",
                  onPress: () =>
                    run(async () => {
                      await savePayroll(data.slug, {
                        action: "archiveWorker",
                        id: worker.id,
                      })
                      await payroll.refresh()
                      router.back()
                    }),
                },
              ]
            )
          }
        >
          Remove from crew
        </Text>
      )}
    </Dashboard>
  )
}
