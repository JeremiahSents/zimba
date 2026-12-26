import {
  daysText,
  netOf,
  type PayPeriod,
  periodName,
  periodRange,
  rateLabel,
} from "@workspace/api/schemas"
import { randomUUID } from "expo-crypto"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { useCallback, useState } from "react"
import { ActivityIndicator, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import {
  Bar,
  Big,
  PeriodBadge,
  PersonRow,
  RowAction,
  red,
  Segmented,
} from "@/components/payroll/ui"
import {
  compact,
  Dashboard,
  health,
  p,
  Sheet,
} from "@/components/projects/project"
import { Action, a, Field } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { Badge, colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
import { today } from "@/lib/ledger"
import { sharePayRunPdf, sharePayslipPdf } from "@/lib/share-pdf"

type Method = "cash" | "mobile_money" | "bank"
const methods: { key: Method; label: string }[] = [
  { key: "cash", label: "Cash" },
  { key: "mobile_money", label: "Mobile money" },
  { key: "bank", label: "Bank" },
]

export default function PayRunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, afterSave } = useWorkspace()
  const payroll = usePayroll()
  const run = payroll.data?.payRuns.find((r) => r.id === id)
  const [sheet, show] = useState<"" | "pay" | string>("")
  const submission = useSubmission()
  const [ready, setReady] = useState(false)
  const [stale, setStale] = useState("")

  // A draft is rebuilt from the latest attendance every time it comes into
  // view, and can't be paid until that's done. The effect depends on plain
  // values because every refresh makes a new `run`, which would loop.
  const { projectId, lineId, periodType, periodStart, status } = run ?? {}
  const { refresh } = payroll
  const canEdit = data.canRecordExpenses && status === "draft"
  useFocusEffect(
    useCallback(() => {
      if (!canEdit || !projectId || !lineId || !periodType || !periodStart)
        return
      let current = true
      setReady(false)
      setStale("")
      savePayroll(data.slug, {
        action: "prepare",
        projectId,
        lineId,
        periodType,
        periodStart,
      })
        .then(refresh)
        .then(() => current && setReady(true))
        .catch(
          (e) =>
            current &&
            setStale(e instanceof Error ? e.message : "Check your connection.")
        )
      return () => {
        current = false
      }
    }, [
      canEdit,
      projectId,
      lineId,
      periodType,
      periodStart,
      data.slug,
      refresh,
    ])
  )

  if (!payroll.data)
    return <ActivityIndicator color={c.green} style={{ marginTop: 80 }} />
  if (!run) return <Missing />
  const project = data.projects.find((q) => q.id === run.projectId)
  const line = project?.lines.find((l) => l.id === run.lineId)
  const currency = project?.currency ?? "UGX"
  const workers = new Map(payroll.data.workers.map((w) => [w.id, w]))
  const total = netOf(run)
  const gross = run.lines.reduce((s, l) => s + l.gross, 0)
  const advances = run.lines.reduce((s, l) => s + l.advance, 0)
  const paid = run.status === "paid"
  const sharing = submission.busy
  const workerCount = `${run.lines.length} ${run.lines.length === 1 ? "worker" : "workers"}`
  const after = line
    ? { budget: line.budget, spent: line.spent + (paid ? 0 : total) }
    : undefined
  const editing = run.lines.find((l) => l.workerId === sheet)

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
            <Text style={a.label}>Pay run</Text>
            <Text
              accessibilityRole="button"
              accessibilityHint="Shares the payroll sheet for the whole crew"
              style={[p.link, { opacity: sharing ? 0.5 : 1 }]}
              disabled={sharing}
              onPress={() =>
                submission.run(() =>
                  sharePayRunPdf(data.slug, run, project?.name)
                )
              }
            >
              Group PDF
            </Text>
          </View>
          <View style={p.between}>
            <Text style={[p.small, { flex: 1 }]}>
              {project?.name} · {periodRange(run)} · {workerCount}
            </Text>
            <Badge status={paid ? "paid" : "not_paid"} />
          </View>
          <PeriodBadge period={run} />
          <Big
            value={Math.round(total).toLocaleString("en-US")}
            unit={currency}
          />
          <Text style={p.small}>
            {paid
              ? `Paid ${run.paidAt ? day(run.paidAt) : ""} · ${label(run.method ?? "")}${run.reference ? ` · ${run.reference}` : ""}${run.paidBy ? ` · by ${run.paidBy}` : ""}`
              : "To pay"}
          </Text>
          {after && (
            <View
              style={{
                backgroundColor: "white",
                borderRadius: 16,
                padding: 14,
                gap: 10,
              }}
            >
              <View style={p.between}>
                <Text style={a.label}>
                  {line?.name} {paid ? "" : "after this run"}
                </Text>
                <Text style={[p.small, { fontVariant: ["tabular-nums"] }]}>
                  {compact(after.spent)} / {compact(after.budget)}
                </Text>
              </View>
              <Bar pct={health(after).pct} color={health(after).color} />
            </View>
          )}
        </>
      }
    >
      {canEdit && project && (
        <BudgetLineField
          project={project}
          value={run.lineId ?? ""}
          onChange={(chosen) =>
            submission.run(async () => {
              await savePayroll(data.slug, {
                action: "prepare",
                projectId: run.projectId,
                lineId: chosen,
                periodType: run.periodType,
                periodStart: run.periodStart,
              })
              await refresh()
            })
          }
        />
      )}
      <View style={p.between}>
        <Text style={[p.title, { fontSize: 19 }]}>Workers</Text>
        {canEdit && (
          <Text
            accessibilityRole="button"
            style={p.link}
            onPress={() =>
              router.push(
                `/payroll/days?project=${encodeURIComponent(run.projectId)}&date=${run.periodEnd < today() ? run.periodEnd : today()}`
              )
            }
          >
            Edit days
          </Text>
        )}
      </View>
      {!run.lines.length && (
        <Text style={a.copy}>
          No wages in this period. Log crew days, then come back to this pay
          run.
        </Text>
      )}
      {run.lines.map((l, i) => {
        const worker = workers.get(l.workerId)
        const name = worker?.name ?? "Worker"
        return (
          <View
            key={l.workerId}
            style={{
              borderBottomWidth: i === run.lines.length - 1 ? 0 : 1,
              borderColor: c.line,
              paddingBottom: 12,
            }}
          >
            <PersonRow
              name={name}
              detail={`${daysText(l.halfDays)} · ${rateLabel(l)}`}
              amount={Math.round(l.gross - l.advance).toLocaleString("en-US")}
              note={
                l.advance
                  ? `${Math.round(l.gross).toLocaleString("en-US")} − ${l.advance.toLocaleString("en-US")} advance`
                  : undefined
              }
              noteColor={red}
              last
            />
            <View style={{ flexDirection: "row", gap: 8, paddingLeft: 56 }}>
              {canEdit && (
                <RowAction
                  label={l.advance ? "Edit advance" : "Advance"}
                  hint={`Advance for ${name}`}
                  onPress={() => show(l.workerId)}
                />
              )}
              <RowAction
                label="Payslip PDF"
                hint={`Share payslip for ${name}`}
                disabled={sharing}
                onPress={() =>
                  submission.run(() =>
                    sharePayslipPdf(data.slug, run, { id: l.workerId, name })
                  )
                }
              />
            </View>
          </View>
        )
      })}
      {stale ? (
        <Text accessibilityRole="alert" style={a.error}>
          Couldn’t load the latest days: {stale} Go back and open this pay run
          again before paying it.
        </Text>
      ) : null}
      {submission.error ? (
        <Text style={a.error}>{submission.error}</Text>
      ) : null}
      <View style={[a.footer, { borderTopWidth: 1, borderColor: c.line }]}>
        <View style={p.between}>
          <Text style={a.copy}>Gross wages</Text>
          <Text style={a.label}>
            {Math.round(gross).toLocaleString("en-US")}
          </Text>
        </View>
        <View style={p.between}>
          <Text style={a.copy}>Advances deducted</Text>
          <Text style={[a.label, { color: red }]}>
            −{advances.toLocaleString("en-US")}
          </Text>
        </View>
        {!paid &&
          (payroll.data.canPay ? (
            <Action
              label="Mark pay run as paid"
              disabled={!total || !ready}
              onPress={() => show("pay")}
            />
          ) : (
            <Text style={a.copy}>
              An owner or accountant marks pay runs as paid.
            </Text>
          ))}
      </View>
      {sheet === "pay" && (
        <PaySheet
          title={`Mark ${periodName(run)} as paid`}
          summary={`${workerCount} · ${money(total, currency)}`}
          total={total}
          lineName={line?.name ?? "the project budget"}
          close={() => show("")}
          confirm={async (change) => {
            await savePayroll(data.slug, {
              action: "pay",
              payRunId: run.id,
              ...change,
            })
            await Promise.all([payroll.refresh(), afterSave()])
            show("")
          }}
        />
      )}
      {editing && (
        <AdvanceSheet
          name={workers.get(editing.workerId)?.name ?? "Worker"}
          period={run}
          gross={editing.gross}
          initial={editing.advance}
          close={() => show("")}
          save={async (advance) => {
            await savePayroll(data.slug, {
              action: "advance",
              payRunId: run.id,
              workerId: editing.workerId,
              advance,
            })
            await payroll.refresh()
            show("")
          }}
        />
      )}
    </Dashboard>
  )
}

function PaySheet({
  title,
  summary,
  total,
  lineName,
  close,
  confirm,
}: {
  title: string
  summary: string
  total: number
  lineName: string
  close: () => void
  confirm: (change: {
    method: Method
    paymentDate: string
    reference?: string
    idempotencyKey: string
  }) => Promise<void>
}) {
  const [method, setMethod] = useState<Method>("mobile_money")
  const [date, setDate] = useState(today())
  const [reference, setReference] = useState("")
  const [key] = useState(randomUUID)
  const { run, busy, error } = useSubmission()
  return (
    <Sheet title={title} close={close}>
      <Text style={a.copy}>
        {summary}. Record how you paid them; Zimba doesn’t send the money.
      </Text>
      <View style={{ gap: 6 }}>
        <Text style={a.label}>Paid by</Text>
        <Segmented items={methods} value={method} onChange={setMethod} />
      </View>
      <DateField
        label="Paid on"
        value={date}
        max={today()}
        onChange={setDate}
      />
      <Field
        label="Reference (optional)"
        value={reference}
        onChangeText={setReference}
        placeholder="Bulk MoMo 25/12"
      />
      <Text style={p.small}>The wages are charged to {lineName}.</Text>
      {error ? <Text style={a.error}>{error}</Text> : null}
      <Action
        label={
          busy ? "Saving…" : `Confirm paid · ${total.toLocaleString("en-US")}`
        }
        disabled={busy}
        onPress={() =>
          run(() =>
            confirm({
              method,
              paymentDate: date,
              reference: reference.trim() || undefined,
              idempotencyKey: key,
            })
          )
        }
      />
    </Sheet>
  )
}

function AdvanceSheet({
  name,
  period,
  gross,
  initial,
  close,
  save,
}: {
  name: string
  period: PayPeriod
  gross: number
  initial: number
  close: () => void
  save: (advance: number) => Promise<void>
}) {
  const [value, setValue] = useState(initial ? String(initial) : "")
  const { run, busy, error } = useSubmission()
  const amount = Number(value.replaceAll(",", "") || 0)
  return (
    <Sheet title={`Advance · ${name}`} close={close}>
      <Text style={a.copy}>
        Money already given to {name} for {periodName(period)}. It’s taken off
        their {gross.toLocaleString("en-US")} wages.
      </Text>
      <Field
        label="Advance"
        value={value}
        onChangeText={setValue}
        keyboardType="number-pad"
        placeholder="0"
      />
      {error ? <Text style={a.error}>{error}</Text> : null}
      <Action
        label={busy ? "Saving…" : "Save advance"}
        disabled={busy || !(amount >= 0 && amount <= gross)}
        onPress={() => run(() => save(amount))}
      />
    </Sheet>
  )
}
