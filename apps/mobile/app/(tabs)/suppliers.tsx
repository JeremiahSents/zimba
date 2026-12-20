import SearchIcon from "@hugeicons/core-free-icons/Search01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Due } from "@/components/expenses/fields"
import { PaymentSheet } from "@/components/expenses/payment-sheet"
import { compact, Dashboard, Pills, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Search } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { label, money } from "@/lib/format"
import { balance, due, totals } from "@/lib/ledger"

export default function Suppliers() {
  const { data } = useWorkspace()
  const [query, set] = useState("")
  const [search, toggle] = useState(false)
  const [tab, select] = useState("All")
  const [pay, show] = useState(false)
  const list = data.suppliers
    .filter((s) =>
      [s.name, s.category, s.contactName].some((v) =>
        v?.toLowerCase().includes(query.trim().toLowerCase())
      )
    )
    .map((s) => {
      const records = data.expenses.filter((e) => e.supplierId === s.id)
      const projects = new Set([
        ...s.assignments.map((a) => a.projectId),
        ...records.map((e) => e.projectId).filter(Boolean),
      ])
      const unpaid = records
        .filter((e) => balance(e) > 0)
        .sort((a, b) => (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z"))
      return { s, projects, unpaid, amounts: totals(unpaid) }
    })
  const owed = list
    .filter((v) => v.unpaid.length)
    .sort(
      (x, y) =>
        x.amounts[0].currency.localeCompare(y.amounts[0].currency) ||
        y.amounts[0].amount - x.amounts[0].amount
    )
  const settled = list.filter((v) => !v.unpaid.length)
  const rows = owed.flatMap((v) => v.unpaid)
  const overdue = rows.filter((r) => due(r) === "Overdue").length
  const amounts = totals(rows)
  const keys = ["All", "Owed", "Settled"]
  const tabs = keys.map(
    (title, i) => `${title}  ${[list, owed, settled][i].length}`
  )
  return (
    <Dashboard
      header={
        <>
          <View style={p.row}>
            <Text style={[a.title, { flex: 1 }]}>Suppliers</Text>
            <Pressable
              style={p.circle}
              accessibilityLabel="Search suppliers"
              onPress={() => {
                toggle(!search)
                set("")
              }}
            >
              <HugeiconsIcon icon={SearchIcon} size={20} color={c.ink} />
            </Pressable>
            {data.canRecordExpenses && (
              <Pressable
                style={[p.pill, { backgroundColor: c.ink }]}
                onPress={() => router.push("/suppliers/new")}
              >
                <Text style={[a.label, { color: "white" }]}>＋ New</Text>
              </Pressable>
            )}
          </View>
          {search && (
            <Search
              value={query}
              onChange={set}
              placeholder="Supplier, category or contact"
            />
          )}
          <View style={{ gap: 3 }}>
            <Text style={p.small}>
              You owe {owed.length}{" "}
              {owed.length === 1 ? "supplier" : "suppliers"}
            </Text>
            {!amounts.length && <Text style={p.num}>0</Text>}
            {amounts.map((t) => (
              <Text style={p.num} key={t.currency}>
                {compact(t.amount)} <Text style={p.unitCopy}>{t.currency}</Text>
              </Text>
            ))}
            <Text
              style={[p.small, { color: rows.length ? "#a04f09" : c.green }]}
            >
              {rows.length
                ? `${rows.length} unpaid receipts · ${overdue} overdue`
                : "All settled"}
            </Text>
          </View>
          <Pills
            items={tabs}
            value={tabs[keys.indexOf(tab)]}
            change={(v) => select(keys[tabs.indexOf(v)])}
          />
        </>
      }
    >
      {[owed, settled].map((group, i) => {
        const title = i ? "Settled" : "Owed"
        if (tab !== "All" && tab !== title) return null
        return (
          <View key={title} style={{ marginBottom: 10 }}>
            <View style={p.between}>
              <Text style={[p.title, { fontSize: 18 }]}>{title}</Text>
              {!i && !!rows.length && data.canRecordExpenses && (
                <Text style={p.link} onPress={() => show(true)}>
                  Pay all
                </Text>
              )}
            </View>
            {!group.length && (
              <Text style={a.copy}>
                No {i ? "settled suppliers" : "outstanding balances"} here.
              </Text>
            )}
            {group.map(({ s, projects, unpaid, amounts }) => (
              <Pressable
                style={[p.row, p.rule]}
                key={s.id}
                onPress={() => router.push(`/suppliers/${s.id}`)}
              >
                <View style={[p.circle, { borderRadius: 12 }]}>
                  <Text style={[a.label, { color: c.muted }]}>
                    {s.name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={a.label}>{s.name}</Text>
                  <Text style={p.small}>
                    {label(s.category)} · {projects.size}{" "}
                    {projects.size === 1 ? "project" : "projects"}
                  </Text>
                </View>
                <View
                  style={{ alignItems: "flex-end", maxWidth: "45%", gap: 4 }}
                >
                  {amounts.map((t) => (
                    <Text
                      style={a.label}
                      key={t.currency}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {money(t.amount, t.currency)}
                    </Text>
                  ))}
                  {unpaid.length ? (
                    <Due row={unpaid[0]} />
                  ) : (
                    <>
                      <Text style={a.label}>0</Text>
                      <Text style={[p.small, { color: c.green }]}>Settled</Text>
                    </>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )
      })}
      {pay && rows.length > 0 && (
        <PaymentSheet rows={rows} close={() => show(false)} />
      )}
    </Dashboard>
  )
}
