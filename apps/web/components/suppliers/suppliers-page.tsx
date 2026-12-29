"use client"

import {
  MoneyBag02Icon,
  PlusSignIcon,
  TaskDone01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { SupplierListItem } from "@workspace/api"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import Link from "next/link"
import { useMemo } from "react"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { StatCard } from "@/components/shared/stat-card"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { getSupplierListItems } from "@/components/suppliers/supplier-data"
import { formatCurrency } from "@/lib/format"
import { spendByMonth } from "@/lib/project-insights"
import type { DashboardOverviewData } from "@/lib/types"

export function SuppliersPage({ data }: { data: DashboardOverviewData }) {
  const slug = useWorkspaceSlug()
  const suppliers = useMemo<SupplierListItem[]>(
    () => getSupplierListItems(data.suppliers, data.expenses),
    [data.suppliers, data.expenses]
  )
  if (suppliers.length === 0) {
    return (
      <DashboardShell>
        <EmptyState
          title="No suppliers yet"
          description="Suppliers appear here once you record a receipt against one, with what you have spent and what is still owed."
          preview={<EmptyStateRows />}
          action={
            <Button
              size="lg"
              className="min-w-40"
              nativeButton={false}
              render={<Link href={`/${slug}/suppliers/new`} />}
            >
              Add supplier
            </Button>
          }
        />
      </DashboardShell>
    )
  }

  const totalReceiptValue = suppliers.reduce(
    (sum, supplier) => sum + supplier.amount,
    0
  )
  const totalPaid = suppliers.reduce((sum, supplier) => sum + supplier.paid, 0)
  const pendingBalance = totalReceiptValue - totalPaid
  const owedTo = suppliers.filter((s) => s.amount > s.paid).length
  const stats = [
    {
      label: "Suppliers we have",
      value: String(suppliers.length),
      detail: `${owedTo} with a balance due`,
      icon: UserGroupIcon,
    },
    {
      label: "Receipt value",
      value: formatCurrency(totalReceiptValue),
      detail: "All receipts",
      icon: MoneyBag02Icon,
      series: spendByMonth(data.expenses, new Date()).map(
        (month) => month.spent
      ),
    },
    {
      label: "Paid to suppliers",
      value: formatCurrency(totalPaid),
      detail: "Payments recorded",
      icon: TaskDone01Icon,
    },
    {
      label: "Pending balance",
      value: formatCurrency(pendingBalance),
      detail: pendingBalance < 0 ? "Paid more than receipts" : "Still to pay",
      icon: MoneyBag02Icon,
    },
  ]

  return (
    <DashboardShell>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-heading font-medium text-sm">All suppliers</h2>
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href={`/${slug}/suppliers/new`} />}
          >
            <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} />
            New supplier
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {suppliers.map((supplier) => {
            const id = supplier.id ?? supplier.supplier_id
            const latest = data.expenses
              .filter((expense) => expense.supplier_id === id)
              .sort((a, b) => b.date.localeCompare(a.date))[0]
            return (
              <Link
                key={id ?? supplier.name}
                href={`/${slug}/suppliers/${id ?? supplier.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="rounded-xl bg-card p-4 shadow-xs outline-none ring-1 ring-border transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-heading font-medium text-sm">
                      {supplier.name}
                    </h3>
                    <p className="truncate text-muted-foreground text-xs">
                      {supplier.contactName ??
                        supplier.phone ??
                        "No contact details"}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {supplier.payments} receipts
                  </Badge>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-border/60 border-y py-3">
                  <Metric
                    label="Incurred"
                    value={formatCurrency(supplier.amount)}
                  />
                  <Metric label="Paid" value={formatCurrency(supplier.paid)} />
                  <Metric
                    label="Balance"
                    value={formatCurrency(supplier.remaining)}
                  />
                </dl>
                <p className="mt-3 text-muted-foreground text-xs">
                  {latest
                    ? `Latest receipt ${new Intl.DateTimeFormat("en-UG", { dateStyle: "medium" }).format(new Date(latest.date))}`
                    : "No receipts yet"}
                </p>
              </Link>
            )
          })}
        </div>
      </section>
    </DashboardShell>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-sm tabular-nums">
        {value}
      </dd>
    </div>
  )
}
