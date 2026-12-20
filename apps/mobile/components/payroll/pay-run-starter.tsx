import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { compact, p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { labourLine, owed, thisWeek, weekLabel } from "@/lib/payroll"

/**
 * Opens this week's pay run for a project, creating or refreshing it from the
 * days logged. Asks which budget line to charge when no line is named for labour.
 */
export function PayRunStarter({ close }: { close: () => void }) {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const [projectId, setProject] = useState("")
  const { run, busy, error } = useSubmission()
  const week = thisWeek()
  const projects = data.projects.filter(
    (q) =>
      q.status === "active" &&
      payroll.data?.workers.some((w) => !w.archived && w.projectId === q.id)
  )
  const chosen = projects.find((q) => q.id === projectId)
  function open(id: string, lineId: string) {
    run(async () => {
      const runId = await savePayroll(data.slug, {
        action: "prepare",
        projectId: id,
        lineId,
        weekStart: week,
      })
      await payroll.refresh()
      close()
      router.push(`/payroll/run/${runId}`)
    })
  }
  function pick(id: string) {
    const project = projects.find((q) => q.id === id)
    if (!project) return
    const line =
      payroll.data?.payRuns.find((r) => r.projectId === id)?.lineId ??
      labourLine(project)?.id
    if (line) open(id, line)
    else setProject(id)
  }
  return (
    <Sheet
      title={chosen ? "Charge wages to" : `Pay run · ${weekLabel(week)}`}
      close={close}
    >
      {error ? <Text style={a.error}>{error}</Text> : null}
      {chosen ? (
        <>
          <Text style={a.copy}>
            {chosen.name} has no budget line named Labour. Choose the line wages
            should count against.
          </Text>
          {chosen.lines.map((line) => (
            <Pressable
              key={line.id}
              disabled={busy}
              onPress={() => open(chosen.id, line.id)}
              style={[p.between, p.rule]}
            >
              <Text style={[a.label, { flex: 1 }]}>{line.name}</Text>
              <Text style={p.small}>
                {compact(line.spent)} / {compact(line.budget)}
              </Text>
            </Pressable>
          ))}
        </>
      ) : (
        projects.map((q) => {
          const total =
            payroll.data?.workers
              .filter((w) => !w.archived && w.projectId === q.id)
              .reduce(
                (sum, w) =>
                  sum + (payroll.data ? owed(payroll.data, w, week).amount : 0),
                0
              ) ?? 0
          return (
            <Pressable
              key={q.id}
              disabled={busy}
              onPress={() => pick(q.id)}
              style={[p.between, p.rule]}
            >
              <Text style={[a.label, { flex: 1 }]}>{q.name}</Text>
              <Text style={[a.label, { color: c.green }]}>
                {q.currency} {compact(total)}
              </Text>
            </Pressable>
          )
        })
      )}
    </Sheet>
  )
}
