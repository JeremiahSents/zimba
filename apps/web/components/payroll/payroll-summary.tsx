"use client"

import {
  Calendar03Icon,
  Invoice01Icon,
  UserGroupIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons"
import {
  type PeriodType,
  payPeriodOf,
  periodName,
  type WagePeriod,
  wageLine,
} from "@workspace/api/schemas"
import { usePayroll } from "@/components/payroll/payroll-context"
import { StatCard } from "@/components/shared/stat-card"
import { formatMoney, formatPercent } from "@/lib/format"

export function PayrollSummary({ periods }: { periods: WagePeriod[] }) {
  const { payroll, projects, today } = usePayroll()
  const active = projects.filter((p) => p.status === "active")
  const crew = payroll.workers.filter((w) => !w.archived)
  const lines = active.flatMap((p) => wageLine(payroll, p) ?? [])
  const budget = lines.reduce((sum, l) => sum + l.budget, 0)
  const spent = lines.reduce((sum, l) => sum + l.spent, 0)
  const total = (status: WagePeriod["status"], type: PeriodType) =>
    periods
      .filter((p) => p.status === status && p.periodType === type)
      .reduce((sum, p) => sum + p.amount, 0)
  const owed = (type: PeriodType) => {
    const missed = total("missed", type)
    return {
      value: formatMoney(total("due", type)),
      detail: missed
        ? `Plus ${formatMoney(missed)} missed earlier`
        : periodName(payPeriodOf(type, today)),
    }
  }
  const cards = [
    { label: "Owed this week", icon: Calendar03Icon, ...owed("weekly") },
    { label: "Owed this month", icon: Invoice01Icon, ...owed("monthly") },
    {
      label: "Active crew",
      icon: UserGroupIcon,
      value: String(crew.length),
      detail: `On ${new Set(crew.map((w) => w.projectId)).size} of ${active.length} projects`,
    },
    {
      label: "Labour budget used",
      icon: Wallet02Icon,
      value: budget ? formatPercent((spent / budget) * 100) : "—",
      detail: budget
        ? `${formatMoney(spent)} of ${formatMoney(budget)}`
        : "No labour budget lines yet",
    },
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {cards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </div>
  )
}
