import type { PayBasis } from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Callout, Segmented } from "@/components/payroll/ui"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"
import { bases, labourLine, unitOf } from "@/lib/payroll"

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
  const { run, busy, error } = useSubmission()
  if (!data.canRecordExpenses || (params.id && !existing)) return <Missing />
  const project = projects.find((q) => q.id === projectId)
  const line = project ? labourLine(project) : undefined
  const amount = Number(rate.replaceAll(",", ""))
  const valid =
    name.trim() &&
    trade &&
    project &&
    amount > 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(start)

  function save() {
    run(async () => {
      if (!project) return
      const id = await savePayroll(data.slug, {
        action: "worker",
        id: existing?.id,
        details: {
          projectId: project.id,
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
          <Segmented
            items={bases.map((b) => ({ key: b.key, label: b.label.slice(4) }))}
            value={basis}
            onChange={setBasis}
          />
        </View>
        <Field
          label={`Rate (${project?.currency ?? "UGX"} per ${unitOf(basis)})`}
          value={rate}
          onChangeText={setRate}
          keyboardType="number-pad"
          placeholder="50,000"
        />
        <Choice
          title="Project"
          items={projects}
          value={projectId}
          onChange={setProject}
        />
        <Field
          label="Start date"
          value={start}
          onChangeText={setStart}
          placeholder="YYYY-MM-DD"
        />
        {project && (
          <Callout title={`Charged to ${line?.name ?? "a budget line"}.`}>
            {line
              ? "Wages count against this project's labour budget line."
              : "This project has no line named Labour. You'll choose one on the first pay run."}
          </Callout>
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
