import Add from "@hugeicons/core-free-icons/Add01Icon"
import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Clock from "@hugeicons/core-free-icons/Clock01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { PayRunStarter } from "@/components/payroll/pay-run-starter"
import { amber, Big, PersonRow, red } from "@/components/payroll/ui"
import { compact, Dashboard, Pills, p } from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"
import {
  daysText,
  owed,
  thisWeek,
  unitOf,
  type Worker,
  weekLabel,
  weekNumber,
} from "@/lib/payroll"

export default function Team() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const [tab, setTab] = useState("Crew")
  const [starting, start] = useState(false)
  const week = thisWeek()
  const crew = payroll.data?.workers.filter((w) => !w.archived) ?? []
  const rows = crew.map((w) => ({
    worker: w,
    ...(payroll.data
      ? owed(payroll.data, w, week)
      : { halfDays: 0, amount: 0 }),
  }))
  const total = rows.reduce((sum, r) => sum + r.amount, 0)
  const unpaidProjects = new Set(
    rows
      .filter(
        (r) =>
          r.amount > 0 &&
          !payroll.data?.payRuns.some(
            (run) =>
              run.projectId === r.worker.projectId &&
              run.periodStart === week &&
              run.status === "paid"
          )
      )
      .map((r) => r.worker.projectId)
  )
  const groups = data.projects
    .map((project) => ({
      project,
      rows: rows.filter((r) => r.worker.projectId === project.id),
    }))
    .filter((g) => g.rows.length)
  const tabs = [`Crew · ${crew.length}`, `App members · ${data.members.length}`]

  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <Text style={[a.title, { flex: 1 }]}>Team</Text>
            {data.canRecordExpenses && tab === "Crew" && (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/payroll/worker/edit")}
                style={[p.pill, { backgroundColor: c.ink, minHeight: 40 }]}
              >
                <HugeiconsIcon icon={Add} size={18} color="white" />
                <Text style={[a.label, { color: "white" }]}>Worker</Text>
              </Pressable>
            )}
            {data.canInvite && tab !== "Crew" && (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/payroll/invite")}
                style={[p.pill, { backgroundColor: c.ink, minHeight: 40 }]}
              >
                <HugeiconsIcon icon={Add} size={18} color="white" />
                <Text style={[a.label, { color: "white" }]}>Invite</Text>
              </Pressable>
            )}
          </View>
          {tab === "Crew" && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens the payroll budget"
              onPress={() => router.push("/payroll/budget")}
              style={{ gap: 4 }}
            >
              <Text style={p.small}>
                Owed this week · Week {weekNumber(week)} · {weekLabel(week)}
              </Text>
              <Big value={compact(total)} unit="UGX" />
              {unpaidProjects.size > 0 && (
                <View style={[p.row, { gap: 6 }]}>
                  <HugeiconsIcon icon={Clock} size={14} color={amber} />
                  <Text style={[p.small, { color: amber }]}>
                    {unpaidProjects.size}{" "}
                    {unpaidProjects.size === 1 ? "pay run" : "pay runs"} due ·{" "}
                    {rows.filter((r) => r.amount > 0).length} workers
                  </Text>
                </View>
              )}
            </Pressable>
          )}
          {tab === "Crew" && data.canRecordExpenses && (
            <View style={[p.row, { gap: 10 }]}>
              <Pressable
                accessibilityRole="button"
                disabled={!crew.length}
                onPress={() => start(true)}
                style={[
                  p.pill,
                  { flex: 1.4, minHeight: 48, opacity: crew.length ? 1 : 0.5 },
                ]}
              >
                <HugeiconsIcon icon={Invoice} size={18} color={c.ink} />
                <Text style={a.label}>Review pay run</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!crew.length}
                onPress={() => router.push("/payroll/days")}
                style={[
                  p.pill,
                  { flex: 1, minHeight: 48, opacity: crew.length ? 1 : 0.5 },
                ]}
              >
                <HugeiconsIcon icon={Calendar} size={18} color={c.ink} />
                <Text style={a.label}>Log days</Text>
              </Pressable>
            </View>
          )}
          <Pills
            items={tabs}
            value={tabs.find((t) => t.startsWith(tab)) ?? tabs[0]}
            change={(t) => setTab(t.startsWith("Crew") ? "Crew" : "Members")}
          />
        </>
      }
    >
      {tab === "Crew" ? (
        <CrewList
          loading={!payroll.data && !payroll.error}
          error={payroll.error}
          retry={payroll.refresh}
          groups={groups}
        />
      ) : (
        <Members />
      )}
      {starting && <PayRunStarter close={() => start(false)} />}
    </Dashboard>
  )
}

function CrewList({
  loading,
  error,
  retry,
  groups,
}: {
  loading: boolean
  error: string
  retry: () => Promise<void>
  groups: {
    project: { id: string; name: string }
    rows: {
      worker: Worker
      halfDays: number
      amount: number
    }[]
  }[]
}) {
  const { run, busy } = useSubmission()
  if (loading)
    return <ActivityIndicator color={c.green} style={{ marginTop: 32 }} />
  if (error)
    return (
      <View style={{ gap: 12, paddingTop: 12 }}>
        <Text style={a.error}>{error}</Text>
        <Action label="Try again" disabled={busy} onPress={() => run(retry)} />
      </View>
    )
  if (!groups.length)
    return (
      <View style={{ gap: 8, paddingTop: 12 }}>
        <Text style={a.label}>No crew yet</Text>
        <Text style={a.copy}>
          Add the workers you pay on site. They don’t need an account: you log
          their days and Zimba works out what you owe.
        </Text>
      </View>
    )
  return groups.map(({ project, rows }) => (
    <View key={project.id}>
      <View style={[p.between, { paddingTop: 4 }]}>
        <Text style={[a.label, { fontSize: 17, flex: 1 }]} numberOfLines={1}>
          {project.name} · {rows.length}
        </Text>
        <Text style={[a.label, { color: c.green }]}>
          {compact(rows.reduce((s, r) => s + r.amount, 0))}
        </Text>
      </View>
      {rows.map(({ worker, halfDays, amount }, i) => (
        <PersonRow
          key={worker.id}
          name={worker.name}
          detail={`${worker.trade} · ${compact(worker.rate)}/${unitOf(worker.payBasis)}`}
          amount={amount.toLocaleString("en-US")}
          note={
            worker.payBasis === "month"
              ? "Monthly"
              : worker.payBasis === "week"
                ? "Weekly"
                : halfDays
                  ? daysText(halfDays)
                  : "No days"
          }
          noteColor={halfDays ? c.muted : red}
          last={i === rows.length - 1}
          onPress={() => router.push(`/payroll/worker/${worker.id}`)}
        />
      ))}
    </View>
  ))
}

function Members() {
  const { data } = useWorkspace()
  return (
    <View>
      {data.members.map((m, i) => (
        <PersonRow
          key={m.id}
          name={m.name}
          detail={label(m.role)}
          last={i === data.members.length - 1 && !data.invitations.length}
        />
      ))}
      {data.invitations.length > 0 && (
        <Text style={[p.small, { letterSpacing: 1, marginTop: 16 }]}>
          INVITED
        </Text>
      )}
      {data.invitations.map((inv, i) => (
        <PersonRow
          key={inv.id}
          name={inv.email}
          avatar="@"
          detail={label(inv.role)}
          note="Pending"
          noteColor={amber}
          last={i === data.invitations.length - 1}
        />
      ))}
      <Text style={[a.copy, { marginTop: 16 }]}>
        App members sign in and record work. Crew who only get paid don’t need
        an account.
      </Text>
    </View>
  )
}
