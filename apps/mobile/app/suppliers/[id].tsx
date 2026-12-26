import { router, useLocalSearchParams } from "expo-router"
import { Alert, Linking, Pressable, Text, View } from "react-native"
import { Due } from "@/components/expenses/fields"
import { compact, Dashboard, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
import { balance, due, receiptName, totals } from "@/lib/ledger"

export default function SupplierDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const s = data.suppliers.find((item) => item.id === id)
  if (!s) return <Missing />
  const receipts = data.expenses.filter((r) => r.supplierId === id)
  const unpaid = receipts
    .filter((r) => balance(r) > 0)
    .sort((a, b) => (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z"))
  const settled = receipts.filter((r) => !balance(r))
  const amounts = totals(unpaid)
  const yearly = receipts.filter(
    (r) => new Date(r.date).getFullYear() === new Date().getFullYear()
  )
  const phone = (s.phone ?? "").replace(/[^0-9+]/g, "")
  const projects = data.projects.filter(
    (q) =>
      s.assignments.some((x) => x.projectId === q.id) ||
      receipts.some((r) => r.projectId === q.id)
  )
  const contact = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert("Couldn’t open this contact."))
  const assign = (project?: string) =>
    router.push({
      pathname: "/suppliers/[id]/assign",
      params: { id, project },
    })
  return (
    <Dashboard
      header={
        <>
          <View style={p.between}>
            <Text
              accessibilityRole="button"
              style={[p.title, { padding: 6 }]}
              onPress={() => router.back()}
            >
              ‹
            </Text>
            {data.canRecordExpenses && (
              <Text
                style={p.link}
                onPress={() =>
                  router.push({
                    pathname: "/suppliers/new",
                    params: { edit: id },
                  })
                }
              >
                Edit
              </Text>
            )}
          </View>
          <View style={p.between}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={[
                  p.title,
                  { fontFamily: "Geist-Regular", color: c.muted },
                ]}
              >
                {label(s.category)} supplier
              </Text>
              <Text style={p.title}>{s.name}</Text>
              {s.contactName && (
                <Text style={p.small}>Contact: {s.contactName}</Text>
              )}
              {s.phone && <Text style={p.small}>{s.phone}</Text>}
            </View>
            <View
              style={[
                p.circle,
                {
                  backgroundColor: "white",
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                },
              ]}
            >
              <Text style={a.label}>
                {s.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()}
              </Text>
            </View>
          </View>
          <View style={p.between}>
            <View style={{ flex: 1 }}>
              <Text style={p.small}>You owe</Text>
              {!amounts.length && <Text style={p.num}>0</Text>}
              {amounts.map((t) => (
                <Text key={t.currency} style={p.num}>
                  {compact(t.amount)} <Text style={p.unit}>{t.currency}</Text>
                </Text>
              ))}
            </View>
            <View
              style={{
                padding: 12,
                borderRadius: 14,
                backgroundColor: "white",
                maxWidth: "48%",
              }}
            >
              <Text style={p.small}>Bought this year</Text>
              {totals(yearly, (r) => r.amount).map((t) => (
                <Text key={t.currency} style={a.label}>
                  {compact(t.amount)} {t.currency}
                </Text>
              ))}
              <Text style={p.small}>{yearly.length} receipts</Text>
            </View>
          </View>
          <Text
            style={[p.small, { color: unpaid.length ? "#a04f09" : c.green }]}
          >
            {unpaid.length} unpaid receipts ·{" "}
            {unpaid.filter((r) => due(r) === "Overdue").length} overdue
          </Text>
          <View style={[p.row, { flexWrap: "wrap" }]}>
            {!!phone && (
              <>
                <Pressable
                  style={p.pill}
                  onPress={() => contact(`tel:${phone}`)}
                >
                  <Text style={a.label}>Call</Text>
                </Pressable>
                <Pressable
                  style={p.pill}
                  onPress={() =>
                    contact(
                      "https://wa.me/" +
                        phone.replace(/^\+/, "").replace(/^0(?=\d{9}$)/, "256")
                    )
                  }
                >
                  <Text style={a.label}>WhatsApp</Text>
                </Pressable>
              </>
            )}
            {data.canRecordExpenses && s.status === "active" && (
              <Pressable
                style={p.pill}
                onPress={() =>
                  router.push({
                    pathname: "/expenses/new",
                    params: { supplier: id },
                  })
                }
              >
                <Text style={a.label}>＋ Expense</Text>
              </Pressable>
            )}
          </View>
        </>
      }
    >
      <View style={p.between}>
        <Text style={[p.title, { fontSize: 18 }]}>Assigned projects</Text>
        {data.canRecordExpenses && (
          <Text style={p.link} onPress={() => assign()}>
            ＋ Assign
          </Text>
        )}
      </View>
      {!projects.length && <Text style={a.copy}>No projects yet.</Text>}
      {projects.map((q) => {
        const related = receipts.filter((r) => r.projectId === q.id)
        const ids = new Set(
          s.assignments.filter((x) => x.projectId === q.id).map((x) => x.lineId)
        )
        const lines = q.lines.filter(
          (l) =>
            ids.has(l.id) ||
            related.some((r) => r.items.some((item) => item.lineId === l.id))
        )
        return (
          <Pressable
            key={q.id}
            style={[p.between, p.rule]}
            onPress={() =>
              data.canRecordExpenses && q.status === "active"
                ? assign(q.id)
                : router.push(`/projects/${q.id}`)
            }
          >
            <View style={{ flex: 1 }}>
              <Text style={a.label}>{q.name}</Text>
              <Text style={p.small}>{lines.map((l) => l.name).join(", ")}</Text>
            </View>
            <Text style={a.label}>
              {money(
                related.reduce((sum, r) => sum + balance(r), 0),
                q.currency
              )}
            </Text>
          </Pressable>
        )
      })}
      {[unpaid, settled].map((group, i) =>
        group.length ? (
          <View key={i ? "paid" : "unpaid"} style={{ paddingTop: 12 }}>
            <View style={p.between}>
              <Text style={[p.title, { fontSize: 18 }]}>
                {i ? "Settled" : "Unpaid receipts"}
              </Text>
              {!i && data.canRecordExpenses && (
                <Text
                  style={p.link}
                  onPress={() =>
                    router.push({
                      pathname: "/expenses/pay",
                      params: { supplierId: id },
                    })
                  }
                >
                  Pay all
                </Text>
              )}
            </View>
            {group.map((r) => (
              <Pressable
                key={r.id}
                style={[p.row, p.rule]}
                onPress={() => router.push(`/expenses/${r.id}`)}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text numberOfLines={2} style={a.label}>
                    {receiptName(r)}
                  </Text>
                  <Text style={p.small}>
                    {r.projectName} · {day(r.date)}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={a.label}>
                    {money(i ? r.amount : balance(r), r.currency)}
                  </Text>
                  <Due row={r} />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null
      )}
    </Dashboard>
  )
}
