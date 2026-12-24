import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { compact, p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { labourLine, type PayWeek } from "@/lib/payroll"

/**
 * Opens the pay run for a project week, creating it from the days logged when
 * there isn't one. Render `sheet`: it asks which budget line to charge when no
 * line is named for labour.
 */
export function usePayRunOpener() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const { run, busy, error } = useSubmission()
  const [choosing, choose] = useState<PayWeek | null>(null)
  const project = data.projects.find((q) => q.id === choosing?.projectId)

  function create(week: PayWeek, lineId: string) {
    run(async () => {
      const runId = await savePayroll(data.slug, {
        action: "prepare",
        projectId: week.projectId,
        lineId,
        weekStart: week.start,
      })
      await payroll.refresh()
      choose(null)
      router.push(`/payroll/run/${runId}`)
    })
  }
  function open(week: PayWeek) {
    if (week.run) {
      router.push(`/payroll/run/${week.run.id}`)
      return
    }
    const owner = data.projects.find((q) => q.id === week.projectId)
    const line =
      payroll.data?.payRuns.find((r) => r.projectId === week.projectId)
        ?.lineId ??
      (owner && labourLine(owner)?.id)
    if (line) create(week, line)
    else choose(week)
  }
  const sheet = choosing && project && (
    <Sheet
      title="Charge wages to"
      close={() => {
        if (!busy) choose(null)
      }}
    >
      <Text style={a.copy}>
        {project.lines.length
          ? `${project.name} has no budget line named Labour. Choose the line wages should count against.`
          : `${project.name} has no budget lines yet. Add one to the project, then open the pay run again.`}
      </Text>
      {error ? <Text style={a.error}>{error}</Text> : null}
      {project.lines.map((line) => (
        <Pressable
          key={line.id}
          accessibilityRole="button"
          disabled={busy}
          onPress={() => create(choosing, line.id)}
          style={[p.between, p.rule]}
        >
          <Text style={[a.label, { flex: 1 }]}>{line.name}</Text>
          <Text style={p.small}>
            {compact(line.spent)} / {compact(line.budget)}
          </Text>
        </Pressable>
      ))}
    </Sheet>
  )
  return { open, busy, error, sheet }
}
