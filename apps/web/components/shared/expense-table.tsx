"use client"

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
import { type ReactNode, useMemo } from "react"
import {
  MobileDataCard,
  MobileDataMeta,
} from "@/components/shared/mobile-data-card"
import { ExpenseStatusBadge } from "@/components/shared/status-badges"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { formatCurrency, formatShortDate, formatTitleCase } from "@/lib/format"
import type { ExpenseTableRow } from "@/lib/types"

const FILTERS: DataTableFilter[] = [
  {
    columnId: "project_name",
    allLabel: "All projects",
    formatOption: formatTitleCase,
  },
  { columnId: "status", allLabel: "All statuses" },
  timeFilter("date"),
]

export function ExpenseTable({
  expenses,
  title,
}: {
  expenses: ExpenseTableRow[]
  title?: ReactNode
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()
  const receiptRows = useMemo(
    () => groupExpensesByReceipt(expenses),
    [expenses]
  )

  const columns = useMemo<ColumnDef<ExpenseTableRow>[]>(
    () => [
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date",
        cell: ({ getValue }) => formatShortDate(getValue<string>()),
      },
      {
        accessorKey: "project_name",
        header: "Project",
        cell: ({ getValue }) => formatTitleCase(getValue<string>()),
      },
      {
        accessorKey: "task_name",
        header: "Task",
        meta: { truncate: true },
      },
      {
        accessorKey: "supplier_name",
        header: "Supplier",
        cell: ({ getValue }) => formatTitleCase(getValue<string>()),
        meta: { cellClassName: "whitespace-nowrap" },
      },
      {
        accessorKey: "item_description",
        header: "Receipt",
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

  const table = useDataTable({ data: receiptRows, columns })

  return (
    <DataTable
      table={table}
      title={title}
      searchPlaceholder="Search expenses..."
      filters={FILTERS}
      onRowClick={(row) =>
        router.push(
          `/${slug}/expenses/receipts/${row.original.receipt_id ?? row.original.id}`
        )
      }
      emptyMessage="No expenses match your search."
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
                  {expense.item_description}
                </span>
              }
              value={formatCurrency(expense.amount)}
              status={<ExpenseStatusBadge status={expense.status} />}
            >
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <MobileDataMeta label="Task">
                  {expense.task_name}
                </MobileDataMeta>
                <MobileDataMeta label="Date">
                  {formatShortDate(expense.date)}
                </MobileDataMeta>
                <div className="col-span-2">
                  <MobileDataMeta label="Supplier">
                    {formatTitleCase(expense.supplier_name)}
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

function groupExpensesByReceipt(
  expenses: ExpenseTableRow[]
): ExpenseTableRow[] {
  const groups = new Map<string, ExpenseTableRow[]>()
  for (const expense of expenses) {
    const id = expense.receipt_id ?? expense.id
    const group = groups.get(id) ?? []
    groups.set(id, [...group, expense])
  }
  return [...groups.values()].map((items) => {
    const first = items[0]
    if (!first) throw new Error("Receipt group cannot be empty")
    return {
      ...first,
      item_description: `${items.length} item${items.length === 1 ? "" : "s"}`,
      amount: items.reduce((sum, item) => sum + item.amount, 0),
    }
  })
}
