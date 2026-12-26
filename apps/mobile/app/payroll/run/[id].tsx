import {
  netOf,
  type PayPeriod,
  periodName,
  periodRange,
  rateLabel,
  workText,
} from "@workspace/api/schemas"
import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import { ActivityIndicator, BackHandler, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { BudgetLineField } from "@/components/payroll/budget-line-field"
import {
  type PaymentDetails,
  usePaymentFields,
} from "@/components/payroll/payment-fields"
import {
  Bar,
  Big,
  PeriodBadge,
  PersonRow,
  RowAction,
  red,
} from "@/components/payroll/ui"
import { compact, Dashboard, health, p } from "@/components/projects/project"
import { Action, a, Field } from "@/components/shared/controls"
import { Badge, colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
import { today } from "@/lib/ledger"
import { sharePayRunPdf, sharePayslipPdf } from "@/lib/share-pdf"

type Submission = ReturnType<typeof useSubmission>

export default function PayRunScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>()
  const { data, afterSave } = useWorkspace()
  const payroll = usePayroll()
  const run = payroll.data?.payRuns.find((r) => r.id === id)
  // The worker whose advance is being edited, or "pay" while confirming.
  const [panel, setPanel] = useState("")
  const submission = useSubmission()
  const [ready, setReady] = useState(false)
  const [stale, setStale] = useState("")

  // A draft is rebuilt from the latest attendance every time it comes into
  // view, and can't be paid until that's done. The effect depends on plain
  // values because every refresh makes a new `run`, which would loop.
  const { projectId, lineId, periodType, periodStart, status } = run ?? {}
  const { slug } = data
  const { refresh } = payroll
  const canEdit = data.canRecordExpenses && status === "draft"
  const currentLine = useRef(lineId)
  useEffect(() => {
    currentLine.current = lineId
  }, [lineId])
  // Set while a rebuild is running or the screen is out of view. Only the
  // rebuild that set it may report back, and no other may start.
  const blocked = useRef<symbol | null>(null)
  const prepare = useCallback(
    async (chosenLine: string) => {
      if (!projectId || !periodType || !periodStart) return
      const turn = Symbol()
      blocked.current = turn
      setReady(false)
      setStale("")
      let problem = ""
      try {
        await savePayroll(slug, {
          action: "prepare",
          projectId,
          lineId: chosenLine,
          periodType,
          periodStart,
        })
        await refresh()
      } catch (e) {
        problem = e instanceof Error ? e.message : "Check your connection."
      }
      if (blocked.current !== turn) return
      blocked.current = null
      if (problem) setStale(problem)
      else setReady(true)
    },
    [projectId, periodType, periodStart, slug, refresh]
  )
  // The screen that made this draft has just prepared it.
  const justPrepared = useRef(fresh === "1")
  useFocusEffect(
    useCallback(() => {
      const skip = justPrepared.current
      justPrepared.current = false
      if (!canEdit || !currentLine.current) return
      if (skip) {
        blocked.current = null
        setReady(true)
      } else void prepare(currentLine.current)
      return () => {
        blocked.current = Symbol()
        setReady(false)
      }
    }, [canEdit, prepare])
  )

  const paying = panel === "pay" && status === "draft"
  const advancing =
    canEdit && Boolean(run?.lines.some((l) => l.workerId === panel))
  const open = paying || advancing
  const saving = open && submission.busy
  useFocusEffect(
    useCallback(() => {
      if (!open) return
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!saving) setPanel("")
        return true
      })
      return () => sub.remove()
    }, [open, saving])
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
  // A failed reload leaves an older total on screen than the one to be paid.
  const problem = canEdit ? stale || payroll.error : ""
  const preparing = canEdit && !ready && !stale
  const locked = submission.busy || open
  const lineLocked = locked || preparing
  function show(next: string) {
    submission.fail("")
    setPanel(next)
  }
  const workerCount = `${run.lines.length} ${run.lines.length === 1 ? "worker" : "workers"}`
  const after = line
    ? { budget: line.budget, spent: line.spent + (paid ? 0 : total) }
    : undefined

  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <Text
              accessibilityRole="button"
              style={p.link}
              disabled={saving}
              onPress={() => router.back()}
            >
              ‹ Back
            </Text>
            <Text style={a.label}>Pay run</Text>
            <Text
              accessibilityRole="button"
              accessibilityHint="Shares the payroll sheet for the whole crew"
              style={[p.link, { opacity: locked ? 0.5 : 1 }]}
              disabled={locked}
              onPress={() =>
                submission.run(() => sharePayRunPdf(slug, run, project?.name))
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
      <Stack.Screen options={{ gestureEnabled: !saving }} />
      {canEdit && project && (
        <View
          pointerEvents={lineLocked ? "none" : "auto"}
          style={{ opacity: lineLocked ? 0.5 : 1 }}
        >
          <BudgetLineField
            project={project}
            value={run.lineId}
            onChange={(chosen) => {
              // A new Labour line can finish saving after the screen has moved on.
              if (!blocked.current) submission.run(() => prepare(chosen))
            }}
          />
        </View>
      )}
      <View style={p.between}>
        <Text style={[p.title, { fontSize: 19 }]}>Workers</Text>
        {canEdit && (
          <Text
            accessibilityRole="button"
            style={[p.link, { opacity: lineLocked ? 0.5 : 1 }]}
            disabled={lineLocked}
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
              detail={`${workText(l.halfDays)} · ${rateLabel(l)}`}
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
                  disabled={lineLocked}
                  onPress={() => show(l.workerId)}
                />
              )}
              <RowAction
                label="Payslip PDF"
                hint={`Share payslip for ${name}`}
                disabled={locked}
                onPress={() =>
                  submission.run(() =>
                    sharePayslipPdf(slug, run, { id: l.workerId, name })
                  )
                }
              />
            </View>
            {advancing && l.workerId === panel && (
              <AdvanceForm
                name={name}
                period={run}
                gross={l.gross}
                initial={l.advance}
                submission={submission}
                cancel={() => show("")}
                save={async (advance) => {
                  await savePayroll(slug, {
                    action: "advance",
                    payRunId: run.id,
                    workerId: l.workerId,
                    advance,
                  })
                  await refresh()
                  setPanel("")
                }}
              />
            )}
          </View>
        )
      })}
      {problem ? (
        <Text accessibilityRole="alert" style={a.error}>
          Couldn’t load the latest days: {problem} Go back and open this pay run
          again before paying it.
        </Text>
      ) : null}
      {submission.error && !open ? (
        <Text accessibilityRole="alert" style={a.error}>
          {submission.error}
        </Text>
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
        {!paid && !payroll.data.canPay && (
          <Text style={a.copy}>
            An owner or accountant marks pay runs as paid.
          </Text>
        )}
        {!paid &&
          payroll.data.canPay &&
          (paying ? (
            <PaymentForm
              title={`Mark ${periodName(run)} as paid`}
              summary={`${workerCount} · ${money(total, currency)}`}
              total={total}
              lineName={line?.name ?? "the project budget"}
              ready={ready && !problem}
              submission={submission}
              cancel={() => show("")}
              confirm={async (payment) => {
                await savePayroll(slug, {
                  action: "pay",
                  payRunId: run.id,
                  ...payment,
                })
                await Promise.all([refresh(), afterSave()])
                setPanel("")
              }}
            />
          ) : (
            <>
              {advancing && (
                <Text style={p.small}>Save or cancel the advance first.</Text>
              )}
              <Action
                label="Mark pay run as paid"
                disabled={!total || !ready || Boolean(problem) || locked}
                onPress={() => show("pay")}
              />
            </>
          ))}
      </View>
    </Dashboard>
  )
}

function PaymentForm({
  title,
  summary,
  total,
  lineName,
  ready,
  submission: { run, busy, error },
  cancel,
  confirm,
}: {
  title: string
  summary: string
  total: number
  lineName: string
  ready: boolean
  submission: Submission
  cancel: () => void
  confirm: (payment: PaymentDetails) => Promise<void>
}) {
  const payment = usePaymentFields()
  return (
    <View style={{ gap: 14, paddingTop: 8 }}>
      <Text accessibilityRole="header" style={[p.title, { fontSize: 19 }]}>
        {title}
      </Text>
      <Text style={a.copy}>
        {summary}. Record how you paid them; Zimba doesn’t send the money.
      </Text>
      {payment.fields}
      <Text style={p.small}>The wages are charged to {lineName}.</Text>
      {error ? (
        <Text accessibilityRole="alert" style={a.error}>
          {error}
        </Text>
      ) : null}
      <Action
        label={
          busy ? "Saving…" : `Confirm paid · ${total.toLocaleString("en-US")}`
        }
        disabled={busy || !ready || !total}
        onPress={() => run(() => confirm(payment.details))}
      />
      <Action label="Cancel" quiet disabled={busy} onPress={cancel} />
    </View>
  )
}

function AdvanceForm({
  name,
  period,
  gross,
  initial,
  submission: { run, busy, error },
  cancel,
  save,
}: {
  name: string
  period: PayPeriod
  gross: number
  initial: number
  submission: Submission
  cancel: () => void
  save: (advance: number) => Promise<void>
}) {
  const [value, setValue] = useState(initial ? String(initial) : "")
  const amount = Number(value.replaceAll(",", "") || 0)
  return (
    <View style={{ gap: 10, paddingLeft: 56, paddingTop: 12 }}>
      <Field
        label="Advance"
        value={value}
        onChangeText={setValue}
        keyboardType="number-pad"
        placeholder="0"
        autoFocus
      />
      <Text style={p.small}>
        Money already given to {name} for {periodName(period)}. It’s taken off
        their {gross.toLocaleString("en-US")} wages.
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={a.error}>
          {error}
        </Text>
      ) : null}
      <View style={p.row}>
        <Action
          label={busy ? "Saving…" : "Save advance"}
          disabled={busy || !(amount >= 0 && amount <= gross)}
          onPress={() => run(() => save(amount))}
        />
        <Action label="Cancel" quiet disabled={busy} onPress={cancel} />
      </View>
    </View>
  )
}
