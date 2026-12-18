import { z } from "zod"

export const mobileWorkspacesSchema = z.object({
  email: z.string(),
  workspaces: z.array(
    z.object({
      slug: z.string(),
      organizationName: z.string(),
      role: z.string(),
      viaGrant: z.boolean(),
    })
  ),
})
export const mobileWorkspaceSchema = z.object({
  slug: z.string(),
  name: z.string(),
  viaGrant: z.boolean(),
  grantExpiresAt: z.string().nullable(),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      location: z.string(),
      status: z.string(),
      currency: z.string(),
      budget: z.number(),
      spent: z.number(),
      startDate: z.string().nullable(),
      endDate: z.string().nullable(),
    })
  ),
  suppliers: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      category: z.string(),
      totalSpent: z.number(),
      expenseCount: z.number(),
    })
  ),
  members: z.array(
    z.object({ id: z.string(), name: z.string(), role: z.string() })
  ),
  expenses: z.array(
    z.object({
      id: z.string(),
      projectId: z.string().optional(),
      projectName: z.string(),
      supplierId: z.string().optional(),
      supplier: z.string(),
      currency: z.string(),
      date: z.string(),
      amount: z.number(),
      paid: z.number(),
      status: z.string(),
      payments: z.array(
        z.object({
          id: z.string(),
          method: z.string(),
          amount: z.number(),
          currency: z.string(),
          date: z.string(),
        })
      ),
    })
  ),
})
export type MobileWorkspace = z.infer<typeof mobileWorkspaceSchema>
export type MobileWorkspaces = z.infer<typeof mobileWorkspacesSchema>
