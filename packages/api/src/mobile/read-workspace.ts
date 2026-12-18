import { listProjectSummariesUseCase } from "../projects/read-projects"
import { readExpenseLedger } from "../receipts/financial-expenses"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { listSupplierSummariesUseCase } from "../suppliers"
import { listTeamUseCase } from "../team/read-team"
import type { MobileWorkspace } from "./schemas"

export async function readMobileWorkspaceUseCase(
  ctx: ResolvedWorkspaceContext
): Promise<MobileWorkspace> {
  const [suppliers, team, ledger] = await Promise.all([
    listSupplierSummariesUseCase(ctx),
    listTeamUseCase(ctx),
    readExpenseLedger(ctx),
  ])
  const projects = await listProjectSummariesUseCase(ctx, ledger.rows)
  return {
    slug: ctx.slug,
    name: ctx.organizationName,
    viaGrant: Boolean(ctx.viaGrantId),
    grantExpiresAt: ctx.grantExpiresAt?.toISOString() ?? null,
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      location: p.location,
      status: p.status,
      currency: p.currency,
      budget: p.budgetCents / 100,
      spent: p.spentCents / 100,
      startDate: p.startDate?.toISOString() ?? null,
      endDate: p.targetEndDate?.toISOString() ?? null,
    })),
    suppliers: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category || "Other",
      totalSpent: Number(s.incurredCents ?? 0) / 100,
      expenseCount: Number(s.receiptCount ?? 0),
    })),
    members: team.members.map(({ id, name, role }) => ({ id, name, role })),
    expenses: groupReceipts(ledger),
  }
}

function groupReceipts(
  ledger: Awaited<ReturnType<typeof readExpenseLedger>>
): MobileWorkspace["expenses"] {
  const receipts = new Map<
    string,
    { amount: number; paid: number; row: (typeof ledger.rows)[number] }
  >()
  for (const row of ledger.rows) {
    const totals = receipts.get(row.receiptId) ?? { amount: 0, paid: 0, row }
    totals.amount += row.amountCents
    totals.paid += row.paidCents
    receipts.set(row.receiptId, totals)
  }
  return Array.from(receipts, ([id, { amount, paid, row }]) => {
    const history =
      row.source === "expense"
        ? ledger.paymentsByExpenseId
        : ledger.paymentsByPayableId
    return {
      id,
      projectId: row.projectId,
      projectName: row.projectName ?? "No project",
      supplierId: row.supplierId,
      supplier: row.supplierName ?? "No supplier",
      currency: row.currency ?? "UGX",
      amount: amount / 100,
      paid: paid / 100,
      date: row.date.toISOString(),
      status:
        paid > 0
          ? paid >= amount
            ? "paid"
            : "partial"
          : (row.paymentStatus ?? "unpaid"),
      payments: (history.get(id) ?? []).map((p) => ({
        id: p.id,
        amount: p.amountCents / 100,
        currency: p.currency,
        method: p.method ?? "Payment",
        date: (p.paymentDate ?? p.createdAt).toISOString(),
      })),
    }
  })
}
