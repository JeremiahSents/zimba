import ArrowDown from "@hugeicons/core-free-icons/ArrowDown01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useMemo, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { Attention } from "@/components/projects/attention"
import { compact, Dashboard, Pills, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { Photo } from "@/components/shared/photo"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { day, money } from "@/lib/format"
import type { Receipt } from "@/lib/ledger"

const status = (e: Receipt) =>
  e.paid >= e.amount ? "Done" : e.paid > 0 ? "Partial" : "Unpaid"

export default function Home() {
  const { data, selectProject, switchWorkspace } = useWorkspace()
  const [selected, select] = useState("")
  const [filter, set] = useState("All")
  const project = data.projects.find((q) => q.id === selected)
  const projectId = project?.id ?? ""
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const records = useMemo(
    () =>
      data.expenses
        .filter((e) => !projectId || e.projectId === projectId)
        .sort((x, y) => y.date.localeCompare(x.date)),
    [data.expenses, projectId]
  )
  const spent = useMemo(() => {
    const sums = new Map<string, number>()
    for (const e of records) {
      const d = new Date(e.date)
      if (d.getFullYear() === year && d.getMonth() === month)
        sums.set(e.currency, (sums.get(e.currency) ?? 0) + e.amount)
    }
    return Array.from(sums)
  }, [records, year, month])
  const outstanding = useMemo(
    () => records.filter((e) => e.amount > e.paid).length,
    [records]
  )
  const activity = useMemo(
    () =>
      records
        .filter((e) => filter === "All" || filter === status(e))
        .slice(0, 10),
    [records, filter]
  )
  const name = data.userName.trim().split(" ")[0]
  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  p.title,
                  { color: c.muted, fontFamily: "Geist-Regular" },
                ]}
              >
                Good{" "}
                {now.getHours() < 12
                  ? "morning"
                  : now.getHours() < 18
                    ? "afternoon"
                    : "evening"}
              </Text>
              {name ? <Text style={p.title}>{name}!</Text> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${data.name}, switch workspace`}
                hitSlop={{ bottom: 8, right: 16 }}
                onPress={switchWorkspace}
                style={[
                  p.row,
                  { gap: 4, minHeight: 32, alignSelf: "flex-start" },
                ]}
              >
                <Text numberOfLines={1} style={[p.small, { flexShrink: 1 }]}>
                  {data.name}
                </Text>
                <HugeiconsIcon icon={ArrowDown} size={14} color={c.muted} />
              </Pressable>
            </View>
            <Pressable
              accessibilityLabel="Profile"
              onPress={() => router.push("/profile")}
              style={[
                p.circle,
                { backgroundColor: c.mint, overflow: "hidden" },
              ]}
            >
              <Text style={[a.label, { color: c.green }]}>
                {(name || data.name).slice(0, 1).toUpperCase()}
              </Text>
              <Photo uri={data.userImage} />
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -16, flexGrow: 0 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
          >
            {[{ id: "", name: "All projects" }, ...data.projects].map((q) => {
              const on = q.id === projectId
              return (
                <Pressable
                  key={q.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    select(q.id)
                    selectProject(q.id)
                    set("All")
                  }}
                  style={[
                    p.pill,
                    { maxWidth: 220 },
                    on && { backgroundColor: c.ink },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      a.label,
                      { fontSize: 13, color: on ? "white" : c.ink },
                    ]}
                  >
                    {q.name}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
          <View>
            <Text style={p.small}>Spent this month</Text>
            {spent.length ? (
              spent.map(([currency, amount]) => (
                <Text key={currency} style={p.num}>
                  {compact(amount)} <Text style={p.unit}>{currency}</Text>
                </Text>
              ))
            ) : (
              <Text style={p.num}>0</Text>
            )}
            <Text style={p.small}>{outstanding} outstanding receipts</Text>
          </View>
        </>
      }
    >
      <Attention projectId={projectId} />
      <View style={p.between}>
        <Text style={[a.label, { fontSize: 17 }]}>Recent activity</Text>
        <Text
          style={p.link}
          onPress={() =>
            router.navigate(project ? `/projects/${project.id}` : "/expenses")
          }
        >
          {project ? "View project" : "See all"}
        </Text>
      </View>
      <Text style={[p.small, { marginTop: -12 }]}>
        {project?.name ?? data.name} · Receipts and payments
      </Text>
      <Pills
        items={["All", "Unpaid", "Partial", "Done"]}
        value={filter}
        change={set}
      />
      {!activity.length && (
        <Text style={a.copy}>No matching receipts yet.</Text>
      )}
      {activity.map((e, i) => (
        <Pressable
          key={e.id}
          style={[
            p.row,
            {
              gap: 12,
              paddingVertical: 10,
              borderBottomWidth:
                i === activity.length - 1 ? 0 : StyleSheet.hairlineWidth,
              borderColor: c.line,
            },
          ]}
          onPress={() => router.push(`/expenses/${e.id}`)}
        >
          <View style={p.circle}>
            <HugeiconsIcon icon={Invoice} size={18} color={c.muted} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text numberOfLines={1} style={a.label}>
              {e.supplier}
            </Text>
            <Text style={p.small}>
              {e.projectName} · {day(e.date)}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end", maxWidth: "46%", gap: 3 }}>
            <Text style={a.label} numberOfLines={1} adjustsFontSizeToFit>
              {money(e.amount, e.currency)}
            </Text>
            <Text
              style={[
                p.small,
                {
                  color: e.paid >= e.amount ? c.green : c.amber,
                  backgroundColor: e.paid >= e.amount ? c.mint : c.amberSoft,
                  paddingHorizontal: 7,
                  borderRadius: 8,
                },
              ]}
            >
              {status(e)}
            </Text>
          </View>
        </Pressable>
      ))}
    </Dashboard>
  )
}
