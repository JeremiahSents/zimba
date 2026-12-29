import "server-only"

import {
  listUserWorkspacesUseCase,
  type ResolvedWorkspaceContext,
  readPaywallUseCase,
  readPlanDaysLeftUseCase,
} from "@workspace/api"
import { SidebarProvider } from "@workspace/ui/components/sidebar"
import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { Paywall } from "@/components/billing/paywall"
import { WorkspaceChrome } from "@/components/shared/workspace-chrome"
import { WorkspaceProvider } from "@/components/shared/workspace-provider"
import { ACCESS_EXPIRED } from "@/core/auth/login-errors"
import {
  getSessionWithOrganization,
  isPlatformStaff,
} from "@/core/auth/service"
import { getWorkspaceContext } from "@/core/auth/workspace-context"

const SIDEBAR_COOKIE_NAME = "sidebar_state"

export default async function WorkspaceLayout({
  children,
  modal,
  params,
}: Readonly<{
  children: React.ReactNode
  modal?: React.ReactNode
  params: Promise<{ workspaceSlug: string }>
}>) {
  const { workspaceSlug } = await params

  const session = await getSessionWithOrganization()
  if (!session) redirect("/login")

  if (!session.organization) {
    // Platform staff have no membership to fall back on, so a lapsed grant
    // lands here. Send them to sign in again rather than into onboarding.
    if (await isPlatformStaff(session.user.id)) {
      redirect(`/login?error=${ACCESS_EXPIRED}`)
    }
    redirect("/pending-approval")
  }

  if (session.organization.locked) {
    const [paywall, { workspaces }] = await Promise.all([
      readPaywallUseCase({
        organizationId: session.organization.organizationId,
        role: session.organization.role as ResolvedWorkspaceContext["role"],
      }),
      listUserWorkspacesUseCase(session.user.id),
    ])
    if (!paywall) redirect(`/${workspaceSlug}/home`)
    return (
      <Paywall
        organizationName={session.organization.organizationName}
        initial={paywall}
        otherWorkspaces={workspaces
          .filter((other) => other.slug !== workspaceSlug)
          .map(({ slug, organizationName }) => ({ slug, organizationName }))}
      />
    )
  }

  let workspace: ResolvedWorkspaceContext | null = null
  try {
    workspace = await getWorkspaceContext(workspaceSlug)
  } catch {
    // redirect() throws, so the decision has to happen outside the catch.
    workspace = null
  }

  if (!workspace) {
    if (await isPlatformStaff(session.user.id)) {
      redirect(`/login?error=${ACCESS_EXPIRED}`)
    }
    notFound()
  }

  const cookieStore = await cookies()
  const sidebarCookie = cookieStore.get(SIDEBAR_COOKIE_NAME)?.value
  const defaultOpen =
    sidebarCookie === undefined ? true : sidebarCookie === "true"

  // Scoped to the workspace actually being viewed, not the session-wide
  // lookup: staff can hold a grant on one tenant while being a real member
  // of another, and the banner belongs only on the granted one.
  const viaGrant = Boolean(workspace.viaGrantId)

  const [planDaysLeft, { workspaces, canCreateWorkspace }] = await Promise.all([
    readPlanDaysLeftUseCase(workspace.organizationId),
    listUserWorkspacesUseCase(session.user.id),
  ])

  const user = {
    image: session.user.image ?? null,
    name: session.user.name,
    organizationName: workspace.organizationName,
    role: workspace.role as string,
    planDaysLeft,
    viaGrant,
  }

  return (
    <WorkspaceProvider
      user={user}
      workspaces={workspaces.map(
        ({ organizationId, organizationName, slug, role, viaGrant: g }) => ({
          organizationId,
          organizationName,
          slug,
          role,
          viaGrant: g,
        })
      )}
      currentSlug={workspace.slug}
      canCreateWorkspace={canCreateWorkspace}
    >
      <SidebarProvider
        defaultOpen={defaultOpen}
        className="min-h-svh w-full bg-transparent"
      >
        <WorkspaceChrome>{children}</WorkspaceChrome>
        {modal}
      </SidebarProvider>
    </WorkspaceProvider>
  )
}
