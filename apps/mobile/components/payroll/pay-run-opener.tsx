import { type WagePeriod, wageLine } from "@workspace/api/schemas"
import { router } from "expo-router"
import { useState } from "react"
import { Text } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import { Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"

/**
 * Opens the pay run for a project's week or month, building it from the days
 * logged. Render `sheet`: it asks for a budget line when the project has none
 * for labour and its workers have none saved.
 */
export function usePayRunOpener() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const { run, busy, error } = useSubmission()
  const [choosing, choose] = useState<WagePeriod | null>(null)
  const project = data.projects.find((q) => q.id === choosing?.projectId)

  function create(period: WagePeriod, lineId: string) {
    run(async () => {
      const runId = await savePayroll(data.slug, {
        action: "prepare",
        projectId: period.projectId,
        lineId,
        periodType: period.periodType,
        periodStart: period.periodStart,
      })
      await payroll.refresh()
      choose(null)
      router.push(`/payroll/run/${runId}`)
    })
  }
  function open(period: WagePeriod) {
    if (period.status === "paid" && period.run) {
      router.push(`/payroll/run/${period.run.id}`)
      return
    }
    const owner = data.projects.find((q) => q.id === period.projectId)
    const line = payroll.data && owner && wageLine(payroll.data, owner, period)
    // The pay run screen brings a draft up to date itself.
    if (line && line.id === period.run?.lineId)
      router.push(`/payroll/run/${period.run.id}`)
    else if (line) create(period, line.id)
    else choose(period)
  }
  const sheet = choosing && project && (
    <Sheet
      title="Charge wages to"
      close={() => {
        if (!busy) choose(null)
      }}
    >
      <Text style={a.copy}>
        {project.name} has no budget line for labour. Choose or create the line
        these wages count against.
      </Text>
      <BudgetLineField
        project={project}
        value=""
        onChange={(lineId) => create(choosing, lineId)}
      />
      {busy ? <Text style={a.copy}>Opening the pay run…</Text> : null}
      {error ? <Text style={a.error}>{error}</Text> : null}
    </Sheet>
  )
  return { open, busy, error, sheet }
}
