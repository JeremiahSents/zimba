import { randomUUID } from "expo-crypto"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { useCallback, useRef, useState } from "react"
import { ActivityIndicator, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { Bar, Big, PersonRow, red, Segmented } from "@/components/payroll/ui"
import {
  compact,
  Dashboard,
  health,
  p,
  Sheet,
} from "@/components/projects/project"
import { Action, a, Field } from "@/components/shared/controls"
import { Badge, colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
import { today } from "@/lib/ledger"
import { daysText, net, unitOf, weekLabel, weekNumber } from "@/lib/payroll"
import { sharePdf } from "@/lib/share-pdf"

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
  const refreshed = useRef(false)

  // Coming back from "Edit days" rebuilds a draft from the latest attendance.
  // Depends on plain values: every refresh makes a new `run`, which would loop.
  const { projectId, lineId, periodStart, status } = run ?? {}
  useFocusEffect(
    useCallback(() => {
      if (!projectId || !lineId || !periodStart || status === "paid") return
      if (!refreshed.current) {
        refreshed.current = true
        return
      }
      void savePayroll(data.slug, {
        action: "prepare",
        projectId,
        lineId,
        weekStart: periodStart,
      })
        .then(payroll.refresh)
        .catch(() => undefined)
    }, [projectId, lineId, periodStart, status, data.slug, payroll.refresh])
  )

  if (!payroll.data)
    return <ActivityIndicator color={c.green} style={{ marginTop: 80 }} />
  if (!run) return <Missing />
  const project = data.projects.find((q) => q.id === run.projectId)
  const line = project?.lines.find((l) => l.id === run.lineId)
  const currency = project?.currency ?? "UGX"
  const workers = new Map(payroll.data.workers.map((w) => [w.id, w]))
  const total = net(run)
  const gross = run.lines.reduce((s, l) => s + l.gross, 0)
  const advances = run.lines.reduce((s, l) => s + l.advance, 0)
  const paid = run.status === "paid"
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
            <Text style={a.label}>
              Pay run · Week {weekNumber(run.periodStart)}
            </Text>
            <Text
              accessibilityRole="button"
              style={[p.link, { opacity: paid && run.expenseId ? 1 : 0 }]}
              disabled={!paid || !run.expenseId || submission.busy}
              onPress={() =>
                run.expenseId &&
                submission.run(() => sharePdf(data.slug, run.expenseId ?? ""))
              }
            >
              PDF
            </Text>
          </View>
          <View style={p.between}>
            <Text style={[p.small, { flex: 1 }]}>
              {project?.name} · {weekLabel(run.periodStart)} ·{" "}
              {run.lines.length} workers
            </Text>
            <Badge status={paid ? "paid" : "not_paid"} />
          </View>
          <Big value={total.toLocaleString("en-US")} unit={currency} />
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
      <View style={p.between}>
        <Text style={[p.title, { fontSize: 19 }]}>Workers</Text>
        {!paid && (
          <Text
            accessibilityRole="button"
            style={p.link}
            onPress={() =>
              router.push(
                `/payroll/days?project=${encodeURIComponent(run.projectId)}&date=${run.periodStart}`
              )
            }
          >
            Edit days
          </Text>
        )}
      </View>
      {!run.lines.length && (
        <Text style={a.copy}>
          No wages this week. Log crew days, then come back to this pay run.
        </Text>
      )}
      {run.lines.map((l, i) => {
        const w = workers.get(l.workerId)
        return (
          <PersonRow
            key={l.workerId}
            name={w?.name ?? "Worker"}
            detail={
              l.payBasis === "day" || l.payBasis === "task"
                ? `${daysText(l.halfDays)} × ${l.rate.toLocaleString("en-US")}`
                : `${l.rate.toLocaleString("en-US")} per ${unitOf(l.payBasis)}`
            }
            amount={(l.gross - l.advance).toLocaleString("en-US")}
            note={
              l.advance
                ? `−${l.advance.toLocaleString("en-US")} advance`
                : undefined
            }
            noteColor={red}
            last={i === run.lines.length - 1}
            onPress={paid ? undefined : () => show(l.workerId)}
          />
        )
      })}
      {submission.error ? (
        <Text style={a.error}>{submission.error}</Text>
      ) : null}
      <View style={[a.footer, { borderTopWidth: 1, borderColor: c.line }]}>
        <View style={p.between}>
          <Text style={a.copy}>Gross wages</Text>
          <Text style={a.label}>{gross.toLocaleString("en-US")}</Text>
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
              disabled={!total}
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
          title={`Mark Week ${weekNumber(run.periodStart)} as paid`}
          summary={`${run.lines.length} workers · ${money(total, currency)}`}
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
      <Field
        label="Paid on"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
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
        disabled={busy || !/^\d{4}-\d{2}-\d{2}$/.test(date)}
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
  gross,
  initial,
  close,
  save,
}: {
  name: string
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
        Money already given to {name} this week. It’s taken off their{" "}
        {gross.toLocaleString("en-US")} wages.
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
