import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import {
  compact,
  Dashboard,
  Pills,
  p,
  Sheet,
} from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { day, money } from "@/lib/format"

export default function Home() {
  const { data, switchWorkspace, selectProject } = useWorkspace()
  const [selected, select] = useState("")
  const [menu, show] = useState(false)
  const [filter, set] = useState("All")
  const project = data.projects.find((q) => q.id === selected)
  const now = new Date()
  const records = data.expenses
    .filter((e) => !project || e.projectId === selected)
    .sort((x, y) => y.date.localeCompare(x.date))
  const month = records.filter((e) => {
    const d = new Date(e.date)
    return (
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    )
  })
  const currencies = Array.from(new Set(month.map((e) => e.currency)))
  const status = (e: (typeof records)[number]) =>
    e.paid >= e.amount ? "Done" : e.paid > 0 ? "Partial" : "Unpaid"
  const activity = records.filter(
    (e) => filter === "All" || filter === status(e)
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
                  { color: c.muted, fontFamily: "Geist_400Regular" },
                ]}
              >
                Good{" "}
                {now.getHours() < 12
                  ? "morning"
                  : now.getHours() < 18
                    ? "afternoon"
                    : "evening"}
              </Text>
              <Text style={p.title}>{name ? `${name}!` : data.name}</Text>
            </View>
            <Pressable
              accessibilityLabel="Switch workspace"
              onPress={switchWorkspace}
              style={[p.circle, { backgroundColor: c.mint }]}
            >
              <Text style={[a.label, { color: c.green }]}>
                {(name || data.name).slice(0, 1).toUpperCase()}
              </Text>
            </Pressable>
          </View>
          <View style={p.between}>
            <View style={{ flex: 1 }}>
              <Text style={p.small}>Spent this month</Text>
              {currencies.length ? (
                currencies.map((cur) => (
                  <Text key={cur} style={p.num}>
                    {compact(
                      month
                        .filter((e) => e.currency === cur)
                        .reduce((s, e) => s + e.amount, 0)
                    )}{" "}
                    <Text style={p.small}>{cur}</Text>
                  </Text>
                ))
              ) : (
                <Text style={p.num}>0</Text>
              )}
              <Text style={[p.small, { color: c.green }]}>
                {records.filter((e) => e.amount > e.paid).length} outstanding
                receipts
              </Text>
            </View>
            <Pressable
              onPress={() => show(true)}
              style={[
                p.row,
                {
                  backgroundColor: "white",
                  borderRadius: 14,
                  padding: 12,
                  width: "42%",
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={p.small}>
                  {data.name}
                </Text>
                <Text numberOfLines={1} style={a.label}>
                  {project?.name ?? "All projects"}
                </Text>
              </View>
              <Text>⌄</Text>
            </Pressable>
          </View>
          <View style={p.row}>
            {[
              data.canRecordExpenses
                ? [
                    "Add expense",
                    `/expenses/new?project=${encodeURIComponent(selected)}`,
                  ]
                : ["Expenses", "/expenses"],
              [
                data.canRecordExpenses ? "Pay" : "Unpaid bills",
                "/expenses?status=outstanding",
              ],
            ].map(([title, url]) => (
              <Pressable
                key={title}
                style={[p.pill, { flex: 1, minHeight: 48 }]}
                onPress={() => router.push(url)}
              >
                <HugeiconsIcon icon={Invoice} size={17} color={c.ink} />
                <Text style={a.label}>{title}</Text>
              </Pressable>
            ))}
          </View>
        </>
      }
    >
      <View style={p.between}>
        <Text style={[a.label, { fontSize: 16 }]}>Recent activity</Text>
        <Text
          style={p.link}
          onPress={() =>
            router.push(project ? `/projects/${project.id}` : "/expenses")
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
      {activity.slice(0, 10).map((e) => (
        <Pressable
          key={e.id}
          style={[p.row, { paddingVertical: 6 }]}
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
                  color: e.paid >= e.amount ? c.green : "#a04f09",
                  backgroundColor: e.paid >= e.amount ? c.mint : "#fcf3e5",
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
      {menu && (
        <Sheet title="Choose project" close={() => show(false)}>
          {[{ id: "", name: "All projects" }, ...data.projects].map((q) => (
            <Text
              accessibilityRole="button"
              key={q.id}
              style={[
                a.label,
                {
                  paddingVertical: 12,
                  color: q.id === selected ? c.green : c.ink,
                },
              ]}
              onPress={() => {
                select(q.id)
                selectProject(q.id)
                show(false)
                set("All")
              }}
            >
              {q.name}
              {q.id === selected ? "  ✓" : ""}
            </Text>
          ))}
        </Sheet>
      )}
    </Dashboard>
  )
}
