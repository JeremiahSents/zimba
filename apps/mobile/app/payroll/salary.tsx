import {
  type MobilePayroll,
  type PayrollWorker,
  periodName,
  salariedWorkers,
  salaryMonths,
  salaryOf,
  workerLine,
} from "@workspace/api/schemas"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import { usePaymentFields } from "@/components/payroll/payment-fields"
import { p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
import { today } from "@/lib/ledger"

/** Records a monthly worker's salary without any days logged. */
export default function PaySalary() {
  const { workerId } = useLocalSearchParams<{ workerId?: string }>()
  const { data } = useWorkspace()
  const payroll = usePayroll()
  if (!payroll.data)
    return (
      <Screen title="Pay salary" back={router.back}>
        {payroll.error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {payroll.error}
          </Text>
        ) : (
          <ActivityIndicator color={c.green} style={{ marginTop: 32 }} />
        )}
      </Screen>
    )
  const workers = payroll.data.canPay
    ? salariedWorkers(payroll.data, data.projects).filter(
        (w) => !workerId || w.id === workerId
      )
    : []
  if (!workers.length) return <Missing />
  return <SalaryForm payroll={payroll.data} workers={workers} />
}

function SalaryForm({
  payroll,
  workers,
}: {
  payroll: MobilePayroll
  /** Who can be chosen, at least one. The first is chosen to start with. */
  workers: PayrollWorker[]
}) {
  const { data, afterSave } = useWorkspace()
  const { refresh } = usePayroll()
  const { run, busy, error } = useSubmission()
  const payment = usePaymentFields()
  const [workerId, setWorker] = useState(workers[0]?.id)
  const [monthStart, setMonth] = useState<string>()
  // Until they are changed, these follow the worker and month chosen.
  const [typed, type] = useState<string>()
  const [chosenLine, chooseLine] = useState<string>()
  const worker = workers.find((w) => w.id === workerId)
  const project = data.projects.find((q) => q.id === worker?.projectId)
  const months = worker ? salaryMonths(worker, today()) : []
  const month = months.find((m) => m.periodStart === monthStart) ?? months[0]
  if (!worker || !project || !month) return <Missing />

  const { paid, left } = salaryOf(payroll, worker, month.periodStart)
  const amount = Number(typed ?? Math.round(left))
  const lineId = chosenLine ?? workerLine(worker, project.lines)?.id ?? ""

  return (
    <Screen
      title="Pay salary"
      back={() => {
        if (!busy) router.back()
      }}
    >
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={{ gap: 14 }}>
        <Text style={a.copy}>
          Record a monthly salary as paid. No days need to be logged, and any
          that are logged for the month count as paid too. Zimba doesn’t send
          the money.
        </Text>
        <Choice
          title="Worker"
          items={workers}
          value={worker.id}
          onChange={(id) => {
            setWorker(id)
            setMonth(undefined)
            type(undefined)
            chooseLine(undefined)
          }}
        />
        <Choice
          title="Month"
          items={months.map((m) => ({
            id: m.periodStart,
            name: periodName(m),
          }))}
          value={month.periodStart}
          onChange={(start) => {
            setMonth(start)
            type(undefined)
          }}
        />
        <Field
          label={`Amount (${project.currency})`}
          value={amount ? amount.toLocaleString("en-US") : ""}
          onChangeText={(text) => type(text.replace(/\D/g, ""))}
          keyboardType="number-pad"
        />
        <Text style={[p.small, { marginTop: -8 }]}>
          {paid
            ? `${money(paid, project.currency)} of ${money(worker.rate, project.currency)} is already paid for ${periodName(month)}.`
            : `Full salary is ${money(worker.rate, project.currency)} a month.`}
        </Text>
        <BudgetLineField
          key={project.id}
          project={project}
          value={lineId}
          onChange={chooseLine}
        />
        {payment.fields}
        {error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <View style={a.footer}>
        <Action
          label={
            busy
              ? "Saving…"
              : `Confirm paid · ${amount.toLocaleString("en-US")}`
          }
          disabled={busy || !amount || !lineId}
          onPress={() =>
            run(async () => {
              await savePayroll(data.slug, {
                action: "paySalary",
                workerId: worker.id,
                lineId,
                month: month.periodStart,
                amount,
                ...payment.details,
              })
              await Promise.all([refresh(), afterSave()])
              router.back()
            })
          }
        />
      </View>
    </Screen>
  )
}
