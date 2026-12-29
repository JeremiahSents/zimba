"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { readBillingOverviewUseCase } from "@workspace/api"
import { DataTable, useDataTable } from "@workspace/ui/components/data-table"
import Link from "next/link"
import { describePlan, formatBillingDay } from "@/lib/billing-format"

type PlanRow = Awaited<
  ReturnType<typeof readBillingOverviewUseCase>
>["organizations"][number]

function planOf(org: PlanRow) {
  if (
    !org.pricingModel ||
    org.amountCents === null ||
    !org.currency ||
    !org.billingInterval
  )
    return null
  return describePlan({
    pricingModel: org.pricingModel,
    amountCents: org.amountCents,
    currency: org.currency,
    billingInterval: org.billingInterval,
  })
}

const COLUMNS: ColumnDef<PlanRow>[] = [
  {
    accessorKey: "organizationName",
    header: "Organization",
    cell: ({ row }) => (
      <Link
        href={`/organizations/${row.original.organizationId}?tab=billing`}
        className="font-medium hover:underline"
      >
        {row.original.organizationName}
      </Link>
    ),
  },
  {
    id: "plan",
    accessorFn: (org) => planOf(org) ?? "No plan, not billed",
    header: "Plan",
    cell: ({ row, getValue }) => (
      <span className={planOf(row.original) ? undefined : "text-warning"}>
        {getValue<string>()}
      </span>
    ),
  },
  {
    accessorKey: "nextBillingDate",
    header: "Next bill",
    cell: ({ row }) =>
      row.original.nextBillingDate
        ? formatBillingDay(row.original.nextBillingDate)
        : "—",
    meta: { align: "right", cellClassName: "whitespace-nowrap" },
  },
]

export function PlansTable({ organizations }: { organizations: PlanRow[] }) {
  const table = useDataTable({ data: organizations, columns: COLUMNS })
  return (
    <DataTable
      table={table}
      title="Plans"
      searchPlaceholder="Search organizations"
      emptyMessage="No organizations yet."
    />
  )
}
