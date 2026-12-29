"use client"

import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { ColumnDef } from "@tanstack/react-table"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"

import {
  MobileDataCard,
  MobileDataMeta,
} from "@/components/shared/mobile-data-card"
import { ExpenseStatusBadge } from "@/components/shared/status-badges"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { formatCurrency, formatShortDate, formatTitleCase } from "@/lib/format"
import type { DashboardOverviewData, ExpenseTableRow } from "@/lib/types"

const FILTERS: DataTableFilter[] = [
  {
    columnId: "project_name",
    allLabel: "All projects",
    formatOption: formatTitleCase,
  },
  { columnId: "task_name", allLabel: "All categories" },
  { columnId: "status", allLabel: "All statuses" },
  timeFilter("date"),
]

export function RecentActivity({
  expenses,
}: {
  expenses: DashboardOverviewData["expenses"]
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()

  const columns = useMemo<ColumnDef<ExpenseTableRow>[]>(
    () => [
      {
        accessorKey: "project_name",
        header: "Project",
        cell: ({ row }) => (
          <span className="font-medium">
            {formatTitleCase(row.original.project_name)}
          </span>
        ),
      },
      {
        accessorKey: "item_description",
        header: "Expense",
        cell: ({ getValue }) => formatTitleCase(getValue<string>()),
        meta: { truncate: true },
      },
      {
        accessorKey: "supplier_name",
        header: "Supplier",
        cell: ({ getValue }) => formatTitleCase(getValue<string>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        accessorKey: "task_name",
        header: "Category",
      },
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date",
        cell: ({ getValue }) => formatShortDate(getValue<string>()),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ExpenseStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ getValue }) => formatCurrency(getValue<number>()),
        meta: {
          align: "right",
          cellClassName: "tabular-nums whitespace-nowrap",
        },
      },
    ],
    []
  )

  const table = useDataTable({ data: expenses, columns })

  return (
    <DataTable
      table={table}
      title="Recent expenses"
      action={
        <Link
          href={`/${slug}/expenses`}
          className="inline-flex items-center gap-1 text-primary text-xs hover:underline"
        >
          View all
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            strokeWidth={1.8}
            className="size-3.5"
          />
        </Link>
      }
      searchPlaceholder="Search expenses..."
      filters={FILTERS}
      onRowClick={(row) =>
        router.push(
          `/${slug}/expenses/receipts/${row.original.receipt_id ?? row.original.id}`
        )
      }
      emptyMessage="No expenses yet."
      renderMobileRow={(row) => {
        const expense = row.original
        return (
          <Link
            href={`/${slug}/expenses/receipts/${expense.receipt_id ?? expense.id}`}
            className="block transition-transform active:scale-[0.99]"
          >
            <MobileDataCard
              eyebrow={formatTitleCase(expense.project_name)}
              title={
                <span className="font-medium text-primary">
                  {formatTitleCase(expense.item_description)}
                </span>
              }
              value={formatCurrency(expense.amount)}
              status={<ExpenseStatusBadge status={expense.status} />}
            >
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <MobileDataMeta label="Supplier">
                  {formatTitleCase(expense.supplier_name)}
                </MobileDataMeta>
                <MobileDataMeta label="Date">
                  {formatShortDate(expense.date)}
                </MobileDataMeta>
                <div className="col-span-2">
                  <MobileDataMeta label="Category">
                    {expense.task_name}
                  </MobileDataMeta>
                </div>
              </dl>
            </MobileDataCard>
          </Link>
        )
      }}
    />
  )
}
