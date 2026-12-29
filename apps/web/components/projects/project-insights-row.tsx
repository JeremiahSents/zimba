import {
  Calendar03Icon,
  ChartLineData01Icon,
  Invoice01Icon,
  MoneyBag02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import Link from "next/link"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { formatCurrency, formatTitleCase } from "@/lib/format"
import { getProjectInsights } from "@/lib/project-insights"
import type { ExpenseTableRow, ProjectDashboardResponse } from "@/lib/types"

function formatFinish(daysLeft: number) {
  if (daysLeft === 0) return "Due to finish today"
  const days = `${Math.abs(daysLeft)} ${Math.abs(daysLeft) === 1 ? "day" : "days"}`
  return daysLeft > 0 ? `${days} until it should finish` : `${days} overdue`
}

/** What deserves a look, each one opening the page that explains it. */
export function ProjectInsightsRow({
  projects,
  expenses,
  now,
}: {
  projects: ProjectDashboardResponse[]
  expenses: ExpenseTableRow[]
  now: Date
}) {
  const slug = useWorkspaceSlug()
  const { closestToBudget, busiest, nextToFinish, unpaid } = getProjectInsights(
    projects,
    expenses,
    now
  )

  const items: {
    label: string
    title: string
    detail: string
    href: string
    icon: IconSvgElement
  }[] = []
  if (closestToBudget)
    items.push({
      label: "Closest to its budget",
      title: formatTitleCase(closestToBudget.name),
      detail:
        closestToBudget.remaining >= 0
          ? `${closestToBudget.pct}% used, ${formatCurrency(closestToBudget.remaining)} left`
          : `${formatCurrency(-closestToBudget.remaining)} over budget`,
      href: `/${slug}/projects/${closestToBudget.id}`,
      icon: ChartLineData01Icon,
    })
  if (busiest)
    items.push({
      label: "Most spent in 30 days",
      title: formatTitleCase(busiest.project.name),
      detail: `${formatCurrency(busiest.spent)} spent`,
      href: `/${slug}/projects/${busiest.project.id}`,
      icon: MoneyBag02Icon,
    })
  if (nextToFinish)
    items.push({
      label:
        nextToFinish.daysLeft < 0 ? "Past its finish date" : "Next to finish",
      title: formatTitleCase(nextToFinish.project.name),
      detail: formatFinish(nextToFinish.daysLeft),
      href: `/${slug}/projects/${nextToFinish.project.id}`,
      icon: Calendar03Icon,
    })
  if (unpaid.expenses > 0)
    items.push({
      label: "Still to pay",
      title: formatCurrency(unpaid.amount),
      detail: `Across ${unpaid.expenses} ${unpaid.expenses === 1 ? "expense" : "expenses"}`,
      href: `/${slug}/expenses`,
      icon: Invoice01Icon,
    })

  if (items.length === 0) return null

  return (
    <section>
      <h2 className="mb-3 font-heading font-medium text-foreground text-sm">
        Worth a look
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {items.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="min-w-0 rounded-xl bg-card p-4 shadow-xs outline-none ring-1 ring-border transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <HugeiconsIcon
                icon={item.icon}
                strokeWidth={1.5}
                className="size-3.5 shrink-0"
              />
              {item.label}
            </p>
            <p className="mt-2 truncate font-medium text-sm">{item.title}</p>
            <p className="mt-0.5 text-muted-foreground text-xs tabular-nums">
              {item.detail}
            </p>
          </Link>
        ))}
      </div>
    </section>
  )
}
