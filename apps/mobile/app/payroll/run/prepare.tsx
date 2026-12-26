import type { PeriodType } from "@workspace/api/schemas"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { Text, View } from "react-native"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import { useCreatePayRun } from "@/components/payroll/pay-run-opener"
import { a, Screen } from "@/components/shared/controls"
import { Missing } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"

const isPeriodType = (value?: string): value is PeriodType =>
  value === "weekly" || value === "monthly"
const isDate = (value?: string): value is string =>
  /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") &&
  !Number.isNaN(Date.parse(value ?? ""))

/** Asks which budget line a project's wages count against, then opens the pay run. */
export default function PreparePayRun() {
  const { projectId, periodType, periodStart } = useLocalSearchParams<{
    projectId?: string
    periodType?: string
    periodStart?: string
  }>()
  const { data } = useWorkspace()
  const { create, busy, error } = useCreatePayRun("replace")
  const project = data.projects.find((q) => q.id === projectId)
  if (
    !data.canRecordExpenses ||
    !project ||
    !isPeriodType(periodType) ||
    !isDate(periodStart)
  )
    return <Missing />
  return (
    <Screen
      title="Charge wages to"
      back={() => {
        if (!busy) router.back()
      }}
    >
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={{ gap: 14 }}>
        <Text style={a.copy}>
          {project.name} has no budget line for labour. Choose or create the
          line these wages count against.
        </Text>
        <View
          pointerEvents={busy ? "none" : "auto"}
          style={{ opacity: busy ? 0.5 : 1 }}
        >
          <BudgetLineField
            project={project}
            value=""
            onChange={(lineId) =>
              create({ projectId: project.id, periodType, periodStart }, lineId)
            }
          />
        </View>
        {busy ? <Text style={a.copy}>Opening the pay run…</Text> : null}
        {error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        ) : null}
      </View>
    </Screen>
  )
}
