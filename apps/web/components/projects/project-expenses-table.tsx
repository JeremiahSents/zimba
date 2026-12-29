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
import type { ExpenseResponse, ExpenseStatus } from "@/lib/types"

function statusLabel(status: ExpenseStatus) {
  return status === "Full" ? "Paid in full" : status
}

const FILTERS: DataTableFilter[] = [
  { columnId: "task_name", allLabel: "All categories" },
  { columnId: "supplier_name", allLabel: "All suppliers" },
  {
    columnId: "status",
    allLabel: "All statuses",
    formatOption: (status) => statusLabel(status as ExpenseStatus),
  },
  timeFilter("date"),
]

export function ProjectExpensesTable({
  expenses,
  title,
}: {
  expenses: ExpenseResponse[]
  title?: ReactNode
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()

  const columns = useMemo<ColumnDef<ExpenseResponse>[]>(
    () => [
      {
        accessorKey: "item_description",
        header: "Item",
        cell: ({ getValue }) => formatTitleCase(getValue<string>()),
        meta: { truncate: true },
      },
      {
        accessorKey: "task_name",
        header: "Category",
      },
      {
        accessorKey: "supplier_name",
        header: "Supplier",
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
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date",
        cell: ({ getValue }) => formatShortDate(getValue<string>()),
        meta: { cellClassName: "tabular-nums whitespace-nowrap" },
      },
      {
        id: "status",
        accessorFn: (expense) => expense.status ?? "Full",
        header: "Status",
        cell: ({ getValue }) => {
          const status = getValue<ExpenseStatus>()
          return (
            <ExpenseStatusBadge status={status} label={statusLabel(status)} />
          )
        },
      },
    ],
    []
  )

  const table = useDataTable({ data: expenses, columns })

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
        const status = expense.status ?? "Full"
        return (
          <Link
            href={`/${slug}/expenses/receipts/${expense.receipt_id ?? expense.id}`}
            className="block transition-transform active:scale-[0.99]"
          >
            <MobileDataCard
              eyebrow={expense.task_name}
              title={
                <span className="font-medium text-primary">
                  {formatTitleCase(expense.item_description)}
                </span>
              }
              value={formatCurrency(expense.amount)}
              status={
                <ExpenseStatusBadge
                  status={status}
                  label={statusLabel(status)}
                />
              }
            >
              <dl className="grid grid-cols-2 gap-4">
                <MobileDataMeta label="Supplier">
                  {expense.supplier_name}
                </MobileDataMeta>
                <MobileDataMeta label="Date">
                  {formatShortDate(expense.date)}
                </MobileDataMeta>
              </dl>
            </MobileDataCard>
          </Link>
        )
      }}
    />
  )
}
