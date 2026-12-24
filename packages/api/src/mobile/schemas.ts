import { z } from "zod"
import { boundedNameSchema, idSchema, maxMoneyCents } from "../shared/schemas"

export const budgetLineSchema = z.object({
  name: boundedNameSchema,
  budget: z
    .number()
    .min(0.01)
    .max(maxMoneyCents / 100)
    .multipleOf(0.01),
})
export const projectDetailsSchema = z
  .object({
    name: boundedNameSchema,
    location: z.string().trim().min(1).max(240),
    buildingType: z.string().trim().min(1).max(120),
    landSize: z.string().trim().min(1).max(240),
    clientName: z.string().trim().max(240).nullable(),
    startDate: z.iso.date().nullable(),
    targetEndDate: z.iso.date().nullable(),
  })
  .refine(
    (v) => !v.startDate || !v.targetEndDate || v.startDate <= v.targetEndDate,
    { message: "The target end date must be on or after the start date." }
  )
export const mobileProjectChangeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    details: projectDetailsSchema,
    allocations: z.array(budgetLineSchema).min(1).max(200),
  }),
  z.object({
    action: z.literal("edit"),
    projectId: idSchema,
    details: projectDetailsSchema,
  }),
  z.object({
    action: z.literal("addLine"),
    projectId: idSchema,
    line: budgetLineSchema,
  }),
])
export type MobileProjectChange = z.infer<typeof mobileProjectChangeSchema>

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
// Defaults to none so an app update can go out before the server sends photos.
const photo = z.string().nullable().default(null)
export const mobileWorkspaceSchema = z.object({
  userName: z.string(),
  userEmail: z.string(),
  userImage: photo,
  signInMethods: z.array(z.string()),
  role: z.string(),
  canManageProjects: z.boolean(),
  canRecordExpenses: z.boolean(),
  slug: z.string(),
  name: z.string(),
  viaGrant: z.boolean(),
  grantExpiresAt: z.string().nullable(),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      location: z.string(),
      buildingType: z.string().nullable(),
      landSize: z.string().nullable(),
      clientName: z.string().nullable(),
      lines: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          budget: z.number(),
          spent: z.number(),
        })
      ),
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
      contactName: z.string().nullable(),
      phone: z.string().nullable(),
      email: z.string().nullable(),
      status: z.string(),
      assignments: z.array(
        z.object({ projectId: z.string(), lineId: z.string() })
      ),
      totalSpent: z.number(),
      expenseCount: z.number(),
    })
  ),
  canInvite: z.boolean(),
  members: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      image: photo,
      role: z.string(),
    })
  ),
  invitations: z.array(
    z.object({ id: z.string(), email: z.string(), role: z.string() })
  ),
  expenses: z.array(
    z.object({
      id: z.string(),
      projectId: z.string().optional(),
      projectName: z.string(),
      supplierId: z.string().optional(),
      supplier: z.string(),
      source: z.enum(["expense", "payable"]),
      dueDate: z.string().nullable(),
      photoUrl: z.string().nullable(),
      enteredBy: z.string().nullable(),
      items: z.array(
        z.object({
          description: z.string(),
          id: z.string(),
          lineId: z.string().optional(),
          lineName: z.string(),
          quantity: z.number(),
          unitRate: z.number(),
          amount: z.number(),
        })
      ),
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
