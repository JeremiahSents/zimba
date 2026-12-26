import { balance, type Receipt, type Supplier, totals } from "@/lib/ledger"

/**
 * Splits suppliers into those owed money, largest balance first, and those settled.
 * Each supplier's unpaid receipts run from the soonest due date.
 */
export function owedBySupplier(suppliers: Supplier[], expenses: Receipt[]) {
  const bills = new Map<string, Receipt[]>()
  for (const row of expenses) {
    if (!row.supplierId || !balance(row)) continue
    const group = bills.get(row.supplierId)
    if (group) group.push(row)
    else bills.set(row.supplierId, [row])
  }
  const list = suppliers.map((supplier) => {
    const unpaid = (bills.get(supplier.id) ?? []).sort((x, y) =>
      (x.dueDate ?? "z").localeCompare(y.dueDate ?? "z")
    )
    return { supplier, unpaid, amounts: totals(unpaid) }
  })
  return {
    owed: list
      .filter((v) => v.unpaid.length)
      .sort(
        (x, y) =>
          x.amounts[0].currency.localeCompare(y.amounts[0].currency) ||
          y.amounts[0].amount - x.amounts[0].amount
      ),
    settled: list.filter((v) => !v.unpaid.length),
  }
}
