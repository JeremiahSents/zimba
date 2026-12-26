import { type PayBasis, rateLabel, workerLine } from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import { Segmented } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"
import { bases, unitOf } from "@/lib/payroll"

const trades = [
  "Foreman",
  "Mason",
  "Porter",
  "Carpenter",
  "Steel fixer",
  "Plumber",
  "Electrician",
  "Painter",
  "Tiler",
  "Welder",
  "Site clerk",
  "Watchman",
  "Driver",
  "Other",
].map((name) => ({ id: name, name }))

export default function EditWorker() {
  const { data, lastProject } = useWorkspace()
  const payroll = usePayroll()
  const params = useLocalSearchParams<{ id?: string; project?: string }>()
  const existing = payroll.data?.workers.find((w) => w.id === params.id)
  const projects = data.projects.filter((q) => q.status === "active")
  const [name, setName] = useState(existing?.name ?? "")
  const [trade, setTrade] = useState(existing?.trade ?? "")
  const [phone, setPhone] = useState(existing?.phone ?? "")
  const [basis, setBasis] = useState<PayBasis>(existing?.payBasis ?? "day")
  const [rate, setRate] = useState(existing ? String(existing.rate) : "")
  const [projectId, setProject] = useState(
    existing?.projectId ??
      params.project ??
      (projects.some((q) => q.id === lastProject)
        ? lastProject
        : (projects[0]?.id ?? ""))
  )
  const [start, setStart] = useState(existing?.startDate ?? today())
  const [chosenLine, setLine] = useState(existing?.budgetItemId ?? null)
  const { run, busy, error } = useSubmission()
  if (!data.canRecordExpenses || (params.id && !existing)) return <Missing />
  const project = projects.find((q) => q.id === projectId)
  const lineId =
    workerLine({ budgetItemId: chosenLine }, project?.lines ?? [])?.id ?? null
  const amount = Number(rate.replaceAll(",", ""))
  const valid = name.trim() && trade && project && amount > 0

  function save() {
    run(async () => {
      if (!project) return
      const id = await savePayroll(data.slug, {
        action: "worker",
        id: existing?.id,
        details: {
          projectId: project.id,
          budgetItemId: lineId,
          name: name.trim(),
          trade,
          phone: phone.trim() || null,
          payBasis: basis,
          rate: amount,
          startDate: start,
        },
      })
      await payroll.refresh()
      router.replace(`/payroll/worker/${id}`)
    })
  }

  return (
    <Screen
      title={existing ? "Edit worker" : "Add worker"}
      back={() => {
        if (!busy) router.back()
      }}
    >
      <View style={{ gap: 14 }}>
        <Field
          label="Full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          placeholder="Kato Brian"
        />
        <Choice
          title="Trade"
          items={trades}
          value={trade}
          onChange={setTrade}
        />
        <View style={{ gap: 6 }}>
          <Field
            label="Phone (mobile money)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+256 7XX XXX XXX"
          />
          <Text style={a.copy}>
            For your records and payslips. Zimba never sends money.
          </Text>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={a.label}>Paid per</Text>
          <Segmented items={bases} value={basis} onChange={setBasis} />
        </View>
        <Field
          label={`Rate (${project?.currency ?? "UGX"} per ${unitOf(basis)})`}
          value={rate}
          onChangeText={setRate}
          keyboardType="number-pad"
          placeholder="50,000"
        />
        <Text style={[p.small, { marginTop: -8 }]}>
          {amount > 0
            ? `${rateLabel({ payBasis: basis, rate: amount })}. `
            : ""}
          {basis === "month"
            ? "Paid on monthly runs, counting 26 working days."
            : basis === "week"
              ? "Paid on weekly runs, counting 6 working days."
              : "Paid on weekly runs."}
        </Text>
        <Choice
          title="Project"
          items={projects}
          value={projectId}
          onChange={(id) => {
            setProject(id)
            setLine(null)
          }}
        />
        <DateField label="Start date" value={start} onChange={setStart} />
        {project && (
          <View style={{ gap: 6 }}>
            <BudgetLineField
              project={project}
              value={lineId ?? ""}
              onChange={setLine}
            />
            <Text style={p.small}>
              New pay runs start on this line. You can change it on the run.
            </Text>
          </View>
        )}
        {error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <View style={a.footer}>
        <Action
          label={busy ? "Saving…" : existing ? "Save changes" : "Add to crew"}
          disabled={busy || !valid}
          onPress={save}
        />
      </View>
    </Screen>
  )
}
