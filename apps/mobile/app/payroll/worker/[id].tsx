import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Call from "@hugeicons/core-free-icons/Call02Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import {
  daysText,
  owed,
  periodName,
  periodRange,
  rateLabel,
  salariedWorkers,
  workerLine,
  workText,
} from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Alert, Linking, Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { SalarySheet } from "@/components/payroll/salary-sheet"
import {
  Avatar,
  Big,
  PeriodBadge,
  PersonRow,
  RowAction,
} from "@/components/payroll/ui"
import { compact, Dashboard, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label } from "@/lib/format"
import { today } from "@/lib/ledger"
import { currentPeriod } from "@/lib/payroll"
import { sharePayslipPdf } from "@/lib/share-pdf"

export default function WorkerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const { run, busy, error } = useSubmission()
  const [paying, pay] = useState(false)
  const worker = payroll.data?.workers.find((w) => w.id === id)
  if (!payroll.data || !worker) return <Missing />
  const project = data.projects.find((q) => q.id === worker.projectId)
  const period = currentPeriod(worker)
  const current = owed(payroll.data, worker, period)
  // Paid runs only: a draft keeps whatever it held when it was last opened.
  const history = payroll.data.payRuns.flatMap((r) => {
    const line = r.lines.find((l) => l.workerId === id)
    return r.status === "paid" && line ? [{ run: r, line }] : []
  })
  const canPaySalary =
    payroll.data.canPay &&
    salariedWorkers(payroll.data, data.projects).includes(worker)
  const year = today().slice(0, 4)
  const paidThisYear = history.filter((x) => x.run.periodStart.startsWith(year))
  const paidTotal = paidThisYear.reduce(
    (s, x) => s + x.line.gross - x.line.advance,
    0
  )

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
            {data.canRecordExpenses && !worker.archived && (
              <Text
                accessibilityRole="button"
                style={p.link}
                onPress={() =>
                  router.push(`/payroll/worker/edit?id=${worker.id}`)
                }
              >
                Edit
              </Text>
            )}
          </View>
          <View style={p.between}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  p.title,
                  { color: c.muted, fontFamily: "Geist_400Regular" },
                ]}
              >
                {worker.trade}
              </Text>
              <Text style={p.title}>{worker.name}</Text>
              <Text style={p.small}>
                {project?.name} · since {day(worker.startDate)}
                {worker.archived ? " · removed from crew" : ""}
              </Text>
            </View>
            <Avatar name={worker.name} />
          </View>
          <View style={[p.between, { alignItems: "flex-end" }]}>
            <View>
              <Text style={p.small}>
                Owed for {periodName(period)} · {daysText(current.halfDays)}
              </Text>
              <Big value={Math.round(current.amount).toLocaleString("en-US")} />
            </View>
            <View
              style={{
                backgroundColor: "white",
                borderRadius: 12,
                padding: 10,
              }}
            >
              <Text style={p.small}>Paid in {year}</Text>
              <Text style={a.label}>
                {compact(paidTotal)} · {paidThisYear.length}{" "}
                {paidThisYear.length === 1 ? "payment" : "payments"}
              </Text>
            </View>
          </View>
          <Text style={p.small}>
            {rateLabel(worker)} · charged to{" "}
            {workerLine(worker, project?.lines ?? [])?.name ?? "no budget line"}
          </Text>
          <View style={[p.row, { gap: 10 }]}>
            {worker.phone && (
              <Pressable
                accessibilityRole="button"
                onPress={() => Linking.openURL(`tel:${worker.phone}`)}
                style={[p.pill, { flex: 1, minHeight: 48 }]}
              >
                <HugeiconsIcon icon={Call} size={18} color={c.ink} />
                <Text style={a.label}>Call</Text>
              </Pressable>
            )}
            {data.canRecordExpenses && !worker.archived && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push(
                    `/payroll/days?project=${encodeURIComponent(worker.projectId)}`
                  )
                }
                style={[p.pill, { flex: 1, minHeight: 48 }]}
              >
                <HugeiconsIcon icon={Calendar} size={18} color={c.ink} />
                <Text style={a.label}>Log days</Text>
              </Pressable>
            )}
          </View>
        </>
      }
    >
      <View style={p.between}>
        <Text style={[p.title, { fontSize: 19 }]}>Payments</Text>
        {canPaySalary && (
          <RowAction
            label="Pay salary"
            hint={`Pay ${worker.name} a salary`}
            onPress={() => pay(true)}
          />
        )}
      </View>
      {paying && <SalarySheet workers={[worker]} close={() => pay(false)} />}
      {!history.length && (
        <Text style={a.copy}>
          No payments yet. Wages show here once a week or month is paid.
        </Text>
      )}
      {history.map(({ run: r, line }, i) => (
        <View
          key={r.id}
          style={{
            borderBottomWidth: i === history.length - 1 ? 0 : 1,
            borderColor: c.line,
            paddingBottom: 12,
          }}
        >
          <PersonRow
            name={periodRange(r)}
            badge={<PeriodBadge period={r} />}
            detail={[
              workText(line.halfDays),
              label(r.method ?? ""),
              r.reference,
            ]
              .filter(Boolean)
              .join(" · ")}
            amount={Math.round(line.gross - line.advance).toLocaleString(
              "en-US"
            )}
            note={
              line.advance
                ? `Paid · −${line.advance.toLocaleString("en-US")} advance`
                : "Paid"
            }
            noteColor={c.green}
            last
            onPress={() => router.push(`/payroll/run/${r.id}`)}
          />
          <View style={{ flexDirection: "row", paddingLeft: 56 }}>
            <RowAction
              label="Payslip PDF"
              hint={`Share payslip for ${periodName(r)}`}
              disabled={busy}
              onPress={() => run(() => sharePayslipPdf(data.slug, r, worker))}
            />
          </View>
        </View>
      ))}
      {error ? <Text style={a.error}>{error}</Text> : null}
      {data.canRecordExpenses && !worker.archived && (
        <Text
          accessibilityRole="button"
          style={[p.link, { color: "#ac241c", marginTop: 16 }]}
          disabled={busy}
          onPress={() =>
            Alert.alert(
              `Remove ${worker.name} from the crew?`,
              "Their past days and payments stay on record.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Remove",
                  style: "destructive",
                  onPress: () =>
                    run(async () => {
                      await savePayroll(data.slug, {
                        action: "archiveWorker",
                        id: worker.id,
                      })
                      await payroll.refresh()
                      router.back()
                    }),
                },
              ]
            )
          }
        >
          Remove from crew
        </Text>
      )}
    </Dashboard>
  )
}
