import type { AdminSupplierWithStatsDto } from "@workspace/api"
import { SuppliersTable } from "@/components/org-detail/suppliers-table"

export function OrgDetailSuppliersTab({
  suppliers,
  currency,
  organizationId,
}: {
  suppliers: AdminSupplierWithStatsDto[]
  currency: string
  organizationId: string
}) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <section>
        <p className="mb-2 font-medium text-primary text-xs">
          Organization suppliers
        </p>
      </section>

      <SuppliersTable
        suppliers={suppliers}
        currency={currency}
        organizationId={organizationId}
        title="Suppliers"
      />
    </div>
  )
}
