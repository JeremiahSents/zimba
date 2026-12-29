"use client"

import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { ColumnDef } from "@tanstack/react-table"
import type {
  SupplierListItem,
  SupplierReceiptRow,
  SupplierReceiptStatus,
} from "@workspace/api"
import {
  DataTable,
  type DataTableFilter,
  timeFilter,
  useDataTable,
  withinDays,
} from "@workspace/ui/components/data-table"
import { useRouter } from "next/navigation"
import { type ReactNode, useMemo, useState } from "react"
import { SupplierReceiptStatusBadge } from "@/components/shared/status-badges"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { SupplierReceiptCard } from "@/components/suppliers/supplier-receipt-card"
import { SupplierSummaryDialog } from "@/components/suppliers/supplier-summary-dialog"
import { formatCurrency, formatShortDate } from "@/lib/format"

const NEWEST_FIRST = [{ id: "date", desc: true }]

const FILTERS: DataTableFilter[] = [
  { columnId: "status", allLabel: "All statuses" },
  timeFilter("date"),
]

export function SupplierTable({
  receipts,
  suppliers,
  title,
}: {
  receipts: SupplierReceiptRow[]
  suppliers: SupplierListItem[]
  title?: ReactNode
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierListItem>()

  const columns = useMemo<ColumnDef<SupplierReceiptRow>[]>(
    () => [
      {
        accessorKey: "supplierName",
        header: "Supplier",
        cell: ({ row }) => (
          <div>
            <button
              type="button"
              className="block max-w-full truncate text-left"
              onClick={(event) => {
                event.stopPropagation()
                setSelectedSupplier(
                  suppliers.find((supplier) =>
                    supplier.id
                      ? supplier.id === row.original.supplierId
                      : supplier.name === row.original.supplierName
                  )
                )
              }}
            >
              {row.original.supplierName}
            </button>
            <p className="mt-1 truncate text-muted-foreground text-xs">
              {row.original.item} · {row.original.project}
            </p>
          </div>
        ),
        meta: { truncate: true },
      },
      {
        accessorKey: "value",
        header: "Receipt value",
        cell: ({ getValue }) => formatCurrency(getValue<number>()),
        meta: {
          align: "right",
          cellClassName: "tabular-nums whitespace-nowrap",
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ getValue }) => (
          <SupplierReceiptStatusBadge
            status={getValue<SupplierReceiptStatus>()}
          />
        ),
      },
      {
        accessorKey: "date",
        filterFn: withinDays,
        header: "Date & time",
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{formatShortDate(row.original.date)}</p>
            <p className="mt-1 text-muted-foreground text-xs">
              {new Date(row.original.createdAt).toLocaleTimeString("en-UG", {
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          </div>
        ),
      },
      {
        id: "open",
        header: "",
        enableSorting: false,
        cell: () => (
          <HugeiconsIcon
            icon={ArrowUpRight01Icon}
            strokeWidth={1.8}
            className="size-4 text-muted-foreground"
          />
        ),
      },
    ],
    [suppliers]
  )

  const table = useDataTable({
    data: receipts,
    columns,
    initialSorting: NEWEST_FIRST,
  })

  return (
    <>
      <DataTable
        table={table}
        title={title}
        searchPlaceholder="Search suppliers or receipts..."
        filters={FILTERS}
        emptyMessage="No receipts match your search."
        onRowClick={(row) =>
          router.push(`/${slug}/expenses/receipts/${row.original.id}`)
        }
        renderMobileRow={(row) => (
          <SupplierReceiptCard receipt={row.original} slug={slug} />
        )}
      />
      <SupplierSummaryDialog
        supplier={selectedSupplier}
        open={Boolean(selectedSupplier)}
        onOpenChange={(open) => !open && setSelectedSupplier(undefined)}
      />
    </>
  )
}
