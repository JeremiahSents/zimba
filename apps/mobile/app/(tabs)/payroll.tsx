import Add from "@hugeicons/core-free-icons/Add01Icon"
import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Clock from "@hugeicons/core-free-icons/Clock01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { payPeriodOf, periodName, periodRange } from "@workspace/api/schemas"
import { router, useLocalSearchParams, useNavigation } from "expo-router"
import { useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { CrewList } from "@/components/payroll/crew-list"
import { usePayRunOpener } from "@/components/payroll/pay-run-opener"
import { PayRuns } from "@/components/payroll/pay-runs"
import { amber, Big, red } from "@/components/payroll/ui"
import { WageBudget } from "@/components/payroll/wage-budget"
import { compact, Dashboard, p } from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { ViewTabs } from "@/components/shared/view-tabs"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"

type PayrollView = "crew" | "runs" | "budget"

export default function Payroll() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const params = useLocalSearchParams<{ view?: PayrollView }>()
  const navigation = useNavigation<{
    setParams: (params: { view?: PayrollView }) => void
  }>()
  const [view, show] = useState<PayrollView>(params.view ?? "crew")
  // Cleared once applied, so the same link works a second time.
  useEffect(() => {
    if (!params.view) return
    show(params.view)
    navigation.setParams({ view: undefined })
  }, [params.view, navigation])
  const opener = usePayRunOpener()
  const retry = useSubmission()
  const week = payPeriodOf("weekly", today())
  const month = payPeriodOf("monthly", today())
  const hasCrew = Boolean(payroll.data?.workers.some((w) => !w.archived))
  const { due, missed, waiting, owed } = useMemo(() => {
    const due = payroll.periods.filter((w) => w.status === "due")
    const missed = payroll.periods.filter((w) => w.status === "missed")
    const owed = { weekly: 0, monthly: 0 }
    for (const w of due) owed[w.periodType] += w.amount
    return { due, missed, waiting: [...due, ...missed], owed }
  }, [payroll.periods])
  const summary = [
    due.length && `${due.length} pay ${due.length === 1 ? "run" : "runs"} due`,
    missed.length && `${missed.length} missed`,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <Text style={[a.title, { flex: 1 }]}>Payroll</Text>
            {data.canRecordExpenses && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add worker"
                onPress={() => router.push("/payroll/worker/edit")}
                style={[p.pill, { backgroundColor: c.ink, minHeight: 40 }]}
              >
                <HugeiconsIcon icon={Add} size={18} color="white" />
                <Text style={[a.label, { color: "white" }]}>Worker</Text>
              </Pressable>
            )}
          </View>
          <View style={{ gap: 4 }}>
            <Text style={p.small}>
              Owed this week · {periodName(week)} · {periodRange(week)}
            </Text>
            <Big value={compact(owed.weekly)} unit="UGX" />
            {owed.monthly > 0 && (
              <Text style={p.small}>
                Monthly staff · {periodName(month)} ·{" "}
                <Text style={a.label}>UGX {compact(owed.monthly)}</Text>
              </Text>
            )}
            {summary !== "" && (
              <View style={[p.row, { gap: 6 }]}>
                <HugeiconsIcon
                  icon={Clock}
                  size={14}
                  color={missed.length ? red : amber}
                />
                <Text style={[p.small, { color: missed.length ? red : amber }]}>
                  {summary}
                </Text>
              </View>
            )}
          </View>
          {data.canRecordExpenses && (
            <View style={[p.row, { gap: 10 }]}>
              <Pressable
                accessibilityRole="button"
                disabled={!hasCrew || opener.busy}
                onPress={() =>
                  waiting.length === 1 && waiting[0]
                    ? opener.open(waiting[0])
                    : show("runs")
                }
                style={[
                  p.pill,
                  {
                    flex: 1.4,
                    minHeight: 48,
                    opacity: hasCrew && !opener.busy ? 1 : 0.5,
                  },
                ]}
              >
                <HugeiconsIcon icon={Invoice} size={18} color={c.ink} />
                <Text style={a.label}>Review pay run</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!hasCrew}
                onPress={() => router.push("/payroll/days")}
                style={[
                  p.pill,
                  { flex: 1, minHeight: 48, opacity: hasCrew ? 1 : 0.5 },
                ]}
              >
                <HugeiconsIcon icon={Calendar} size={18} color={c.ink} />
                <Text style={a.label}>Log days</Text>
              </Pressable>
            </View>
          )}
        </>
      }
    >
      <ViewTabs
        items={[
          { key: "crew", label: "Crew" },
          { key: "runs", label: "Pay runs", count: waiting.length },
          { key: "budget", label: "Budget" },
        ]}
        value={view}
        onChange={show}
      />
      {opener.error ? (
        <Text accessibilityRole="alert" style={a.error}>
          {opener.error}
        </Text>
      ) : null}
      {payroll.data ? (
        <>
          {view === "crew" && <CrewList payroll={payroll.data} />}
          {view === "runs" && <PayRuns open={opener.open} busy={opener.busy} />}
          {view === "budget" && <WageBudget payroll={payroll.data} />}
        </>
      ) : payroll.error ? (
        <View style={{ gap: 12 }}>
          <Text style={a.error}>{payroll.error}</Text>
          <Action
            label="Try again"
            disabled={retry.busy}
            onPress={() => retry.run(payroll.refresh)}
          />
        </View>
      ) : (
        <ActivityIndicator color={c.green} style={{ marginTop: 32 }} />
      )}
    </Dashboard>
  )
}
