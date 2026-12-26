import Add from "@hugeicons/core-free-icons/Add01Icon"
import Documents from "@hugeicons/core-free-icons/File02Icon"
import SearchIcon from "@hugeicons/core-free-icons/Search01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, useLocalSearchParams, useNavigation } from "expo-router"
import { useEffect, useMemo, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { AllExpenses, UnpaidBills } from "@/components/expenses/bills"
import { ByDay } from "@/components/expenses/by-day"
import { SupplierBalances } from "@/components/expenses/supplier-balances"
import { compact, Dashboard, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Search } from "@/components/shared/ui"
import { ViewTabs } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { balance, due, receiptName, totals } from "@/lib/ledger"

type ExpensesView = "all" | "unpaid" | "day" | "suppliers"

const matches = (text: string, ...values: (string | null)[]) =>
  values.some((v) => v?.toLowerCase().includes(text))

export default function Expenses() {
  const { data } = useWorkspace()
  const params = useLocalSearchParams<{ view?: ExpensesView }>()
  const navigation = useNavigation<{
    setParams: (params: { view?: ExpensesView }) => void
  }>()
  const [view, show] = useState(params.view ?? "all")
  useEffect(() => {
    if (!params.view) return
    show(params.view)
    navigation.setParams({ view: undefined })
  }, [params.view, navigation])
  const [searching, toggle] = useState(false)
  const [query, set] = useState("")
  const text = query.trim().toLowerCase()
  const unpaid = useMemo(
    () => data.expenses.filter((e) => balance(e) > 0),
    [data.expenses]
  )
  const overdue = useMemo(
    () => unpaid.filter((e) => due(e) === "Overdue").length,
    [unpaid]
  )
  const rows = useMemo(() => {
    const source = view === "unpaid" ? unpaid : data.expenses
    return text
      ? source.filter((e) =>
          matches(text, e.supplier, e.projectName, receiptName(e))
        )
      : source
  }, [view, unpaid, data.expenses, text])
  const suppliers = useMemo(
    () =>
      text
        ? data.suppliers.filter((s) =>
            matches(text, s.name, s.category, s.contactName)
          )
        : data.suppliers,
    [data.suppliers, text]
  )
  const header = (
    <>
      <View style={p.row}>
        <Text style={[a.title, { flex: 1 }]}>Expenses</Text>
        <Pressable
          style={p.circle}
          accessibilityRole="button"
          accessibilityLabel="Search expenses"
          onPress={() => {
            toggle(!searching)
            set("")
          }}
        >
          <HugeiconsIcon icon={SearchIcon} size={20} color={c.ink} />
        </Pressable>
        <Pressable
          style={p.circle}
          accessibilityRole="button"
          accessibilityLabel="Documents"
          onPress={() => router.push("/documents")}
        >
          <HugeiconsIcon icon={Documents} size={20} color={c.ink} />
        </Pressable>
        {data.canRecordExpenses && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            style={[p.pill, { backgroundColor: c.ink, minHeight: 40 }]}
            onPress={() => router.push("/expenses/new")}
          >
            <HugeiconsIcon icon={Add} size={18} color="white" />
            <Text style={[a.label, { color: "white" }]}>New</Text>
          </Pressable>
        )}
      </View>
      {searching && (
        <Search
          value={query}
          onChange={set}
          placeholder="Supplier, item or project"
        />
      )}
      <View style={{ gap: 3 }}>
        <Text style={p.small}>Unpaid bills</Text>
        {!unpaid.length && <Text style={p.num}>0</Text>}
        {totals(unpaid).map((t) => (
          <Text style={p.num} key={t.currency}>
            {compact(t.amount)} <Text style={p.unitCopy}>{t.currency}</Text>
          </Text>
        ))}
        <Text style={[p.small, { color: unpaid.length ? "#a04f09" : c.green }]}>
          {unpaid.length
            ? `${unpaid.length} unpaid ${unpaid.length === 1 ? "receipt" : "receipts"} · ${overdue} overdue`
            : "All settled"}
        </Text>
      </View>
    </>
  )
  const tabs = (
    <ViewTabs
      items={[
        { key: "all", label: "All" },
        { key: "unpaid", label: "Unpaid", count: unpaid.length },
        { key: "day", label: "By day" },
        { key: "suppliers", label: "Suppliers" },
      ]}
      value={view}
      onChange={show}
    />
  )
  if (view === "unpaid")
    return (
      <UnpaidBills rows={rows} header={header}>
        {tabs}
      </UnpaidBills>
    )
  if (view === "day" || view === "suppliers")
    return (
      <Dashboard header={header}>
        {tabs}
        {view === "day" ? (
          <ByDay rows={rows} />
        ) : (
          <SupplierBalances suppliers={suppliers} filtered={!!text} />
        )}
      </Dashboard>
    )
  return (
    <AllExpenses rows={rows} header={header}>
      {tabs}
    </AllExpenses>
  )
}
