import Clock from "@hugeicons/core-free-icons/Clock01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import type { WagePeriod } from "@workspace/api/schemas"
import { router } from "expo-router"
import { memo } from "react"
import { Pressable, Text, View } from "react-native"
import { sumText } from "@/components/expenses/bills"
import { amber, red } from "@/components/payroll/ui"
import { compact, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { Chevron, colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { balance, due } from "@/lib/ledger"
import { dueText } from "@/lib/payroll"

/** Wages and bills waiting to be paid, for one project or all of them. */
export const Attention = memo(function Attention({
  projectId,
}: {
  projectId: string
}) {
  const { data } = useWorkspace()
  const { periods } = usePayroll()
  const here = (row: { projectId?: string }) =>
    !projectId || row.projectId === projectId
  const wages = (status: WagePeriod["status"]) => {
    const rows = periods.filter((w) => w.status === status && here(w))
    const amount = rows.reduce((sum, w) => sum + w.amount, 0)
    // The next one to close is the one worth naming.
    const [next] = rows.sort((x, y) => x.periodEnd.localeCompare(y.periodEnd))
    return { count: rows.length, text: `${compact(amount)} UGX`, next }
  }
  const missed = wages("missed")
  const current = wages("due")
  const late = data.expenses.filter((e) => here(e) && due(e) === "Overdue")
  const plural = (n: number, noun: string) =>
    `${n} ${noun}${n === 1 ? "" : "s"}`
  const items = [
    {
      count: missed.count,
      title: `${plural(missed.count, "missed pay run")}`,
      detail: `${missed.text} not paid`,
      icon: Clock,
      color: red,
      url: "/payroll?view=runs",
    },
    {
      count: late.length,
      title: `${plural(late.length, "late bill")}`,
      detail: `${sumText(late, balance)} overdue`,
      icon: Invoice,
      color: red,
      url: "/expenses?view=unpaid",
    },
    {
      count: current.count,
      title: `${plural(current.count, "pay run")} due`,
      detail: `${current.text}${current.next ? ` · ${dueText(current.next)}` : ""}`,
      icon: Clock,
      color: amber,
      url: "/payroll?view=runs",
    },
  ].filter((item) => item.count > 0)
  if (!items.length) return null
  return (
    <View>
      <Heading title="Needs attention" />
      {items.map(({ title, detail, icon, color, url }, i) => (
        <Pressable
          key={title}
          accessibilityRole="button"
          onPress={() => router.navigate(url)}
          style={[
            p.row,
            p.rule,
            { gap: 12 },
            i === items.length - 1 && { borderBottomWidth: 0 },
          ]}
        >
          <View
            style={[
              p.circle,
              { backgroundColor: color === red ? c.redSoft : c.amberSoft },
            ]}
          >
            <HugeiconsIcon icon={icon} size={18} color={color} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={a.label}>{title}</Text>
            <Text style={[p.small, { color }]}>{detail}</Text>
          </View>
          <Chevron />
        </Pressable>
      ))}
    </View>
  )
})
