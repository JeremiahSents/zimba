import { db } from "@workspace/db"
import { listSignInProviders } from "@workspace/db/auth"
import { listAssignments } from "@workspace/db/project_supplier"
import {
  listArchivedProjectSummariesUseCase,
  listProjectSummariesUseCase,
} from "../projects/read-projects"
import { readExpenseLedger } from "../receipts/financial-expenses"
import { canManageWorkspace } from "../shared/authorization"
import type { ResolvedWorkspaceContext } from "../shared/organization-types"
import { listSupplierSummariesUseCase } from "../suppliers"
import { listTeamUseCase } from "../team/read-team"
import type { MobileWorkspace } from "./schemas"

export async function readMobileWorkspaceUseCase(
  ctx: ResolvedWorkspaceContext
): Promise<MobileWorkspace> {
  const [suppliers, team, ledger, assignments, providers] = await Promise.all([
    listSupplierSummariesUseCase(ctx),
    listTeamUseCase(ctx),
    readExpenseLedger(ctx),
    listAssignments(db, ctx.organizationId),
    listSignInProviders(db, ctx.userId),
  ])
  const self = team.members.find((m) => m.userId === ctx.userId)
  const [active, archived] = await Promise.all([
    listProjectSummariesUseCase(ctx, ledger.rows),
    listArchivedProjectSummariesUseCase(ctx, ledger.rows),
  ])
  const spent = new Map<string, number>()
  for (const row of ledger.rows)
    if (row.allocationId)
      spent.set(
        row.allocationId,
        (spent.get(row.allocationId) ?? 0) + row.amountCents
      )
  return {
    userName: self?.name ?? "",
    userEmail: self?.email ?? "",
    userImage: self?.image ?? null,
    signInMethods: providers.map((p) => p.providerId),
    role: ctx.role,
    canManageProjects: canManageWorkspace(ctx.role),
    canRecordExpenses: ctx.role !== "viewer",
    slug: ctx.slug,
    name: ctx.organizationName,
    viaGrant: Boolean(ctx.viaGrantId),
    grantExpiresAt: ctx.grantExpiresAt?.toISOString() ?? null,
    projects: [...active, ...archived].map((p) => ({
      id: p.id,
      name: p.name,
      location: p.location,
      status: p.archivedAt ? "archived" : p.status,
      clientName: p.clientName,
      buildingType: p.buildingType,
      landSize: p.landSize,
      lines: p.allocations.map((line) => ({
        id: line.id,
        name: line.name,
        budget: line.budgetCents / 100,
        spent: (spent.get(line.id) ?? 0) / 100,
      })),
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
      status: s.status,
      phone: s.phone,
      contactName: s.contactName,
      email: s.email,
      assignments: assignments
        .filter((link) => link.supplierId === s.id)
        .map((link) => ({
          projectId: link.projectId,
          lineId: link.budgetItemId,
        })),
      totalSpent: Number(s.incurredCents ?? 0) / 100,
      expenseCount: Number(s.receiptCount ?? 0),
    })),
    canInvite: ctx.role === "owner" || ctx.role === "site_manager",
    members: team.members.map(({ id, name, image, role }) => ({
      id,
      name,
      image,
      role,
    })),
    invitations: team.invitations.map(({ id, email, role }) => ({
      id,
      email,
      role,
    })),
    expenses: groupReceipts(
      ledger,
      new Map(team.members.map((m) => [m.userId, m.name]))
    ),
  }
}

function groupReceipts(
  ledger: Awaited<ReturnType<typeof readExpenseLedger>>,
  names: Map<string, string>
): MobileWorkspace["expenses"] {
  const receipts = new Map<
    string,
    {
      amount: number
      paid: number
      row: (typeof ledger.rows)[number]
      items: MobileWorkspace["expenses"][number]["items"]
    }
  >()
  for (const row of ledger.rows) {
    const totals = receipts.get(row.receiptId) ?? {
      amount: 0,
      paid: 0,
      row,
      items: [] as MobileWorkspace["expenses"][number]["items"],
    }
    totals.items.push({
      id: row.id,
      description: row.itemDescription,
      lineId: row.allocationId,
      lineName: row.taskName,
      quantity: row.quantity ?? 1,
      unitRate: (row.unitRateCents ?? row.amountCents) / 100,
      amount: row.amountCents / 100,
    })
    totals.amount += row.amountCents
    totals.paid += row.paidCents
    receipts.set(row.receiptId, totals)
  }
  return Array.from(receipts, ([id, { amount, paid, row, items }]) => {
    const history =
      row.source === "expense"
        ? ledger.paymentsByExpenseId
        : ledger.paymentsByPayableId
    return {
      id,
      projectId: row.projectId,
      items,
      source: row.source,
      photoUrl: row.photoUrl ?? null,
      dueDate: row.dueDate?.toISOString() ?? null,
      enteredBy: row.enteredBy ? (names.get(row.enteredBy) ?? null) : null,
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
