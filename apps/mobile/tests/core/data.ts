import type { MobilePayroll, MobileWorkspace } from "@workspace/api/schemas"

export function workspaceData(
  slug: string,
  change: Partial<MobileWorkspace> = {}
): MobileWorkspace {
  return {
    name: slug,
    role: "owner",
    userName: "Alex",
    userEmail: "alex@example.com",
    userImage: null,
    signInMethods: ["credential"],
    canManageProjects: true,
    canRecordExpenses: true,
    slug,
    viaGrant: false,
    grantExpiresAt: null,
    projects: [],
    canInvite: false,
    members: [],
    invitations: [],
    expenses: [],
    suppliers: [],
    ...change,
  }
}

export const payrollData: MobilePayroll = {
  canPay: true,
  since: "2026-01-01",
  workers: [],
  attendance: [],
  payRuns: [],
}
