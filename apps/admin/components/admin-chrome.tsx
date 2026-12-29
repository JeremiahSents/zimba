"use client"

import { LayoutAlignRightIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@workspace/ui/components/button"
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@workspace/ui/components/sidebar"
import { SignOutButton } from "@workspace/ui/components/sign-out-button"
import { usePathname, useRouter } from "next/navigation"
import type { ReactNode } from "react"
import {
  AdminBreadcrumbs,
  BreadcrumbProvider,
} from "@/components/breadcrumb-context"
import { MobileAdminNav } from "@/components/mobile-admin-nav"
import { type AdminSidebarUser, SuperAdminSidebar } from "@/components/sidebar"
import { authClient } from "@/lib/auth-client"

/**
 * The persistent admin frame: sidebar, topbar, and mobile nav. Modeled on the
 * web app's WorkspaceChrome — the sidebar is `variant="inset"` so the content
 * pane reads as a raised sheet, and the topbar is a quiet location strip that
 * leaves "what is this" to each page's own h1 (rendered via AdminDashboardShell).
 *
 * Lives in the layout so it survives navigation; putting it in a page would
 * unmount the whole shell on every route change.
 */
export function AdminChrome({
  user,
  defaultOpen,
  children,
}: {
  user: AdminSidebarUser
  defaultOpen: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-dvh bg-sidebar">
      <SidebarProvider defaultOpen={defaultOpen}>
        <BreadcrumbProvider>
          <SuperAdminSidebar user={user} />
          <SidebarInset className="flex w-full min-w-0 flex-col overflow-clip bg-background pb-[calc(var(--mobile-bottom-space)+1rem)] md:pb-0">
            <AdminTopbar />
            {children}
          </SidebarInset>
          <MobileAdminNav />
        </BreadcrumbProvider>
      </SidebarProvider>
    </div>
  )
}

function getPageTitle(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean)
  if (segments.length === 0 || segments[0] === "overview") {
    return "Overview"
  }

  const root = segments[0] ?? "overview"
  const isDetail = segments.length > 1

  switch (root) {
    case "organizations":
      return isDetail ? "Organization Details" : "Organizations"
    case "users":
      return isDetail ? "User Details" : "Users"
    case "applications":
      return isDetail ? "Application Details" : "Applications"
    case "transfers":
      return "Applications"
    case "activity":
      return "Activity log"
    case "system":
      return "System"
    case "settings":
      return "Settings"
    default: {
      return root.charAt(0).toUpperCase() + root.slice(1).replace(/-/g, " ")
    }
  }
}

function AdminTopbar() {
  const { state, toggleSidebar } = useSidebar()
  const router = useRouter()
  const pathname = usePathname()
  const title = getPageTitle(pathname)

  async function handleSignOut() {
    await authClient.signOut().catch(console.error)
    router.push("/login")
    router.refresh()
  }

  return (
    <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:min-h-14 sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          {state === "collapsed" ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleSidebar}
              aria-label="Open navigation"
              className="-ml-1.5 hidden text-muted-foreground hover:text-foreground md:inline-flex"
            >
              <HugeiconsIcon icon={LayoutAlignRightIcon} strokeWidth={1.5} />
            </Button>
          ) : null}
          <AdminBreadcrumbs />
          <span className="truncate font-medium text-foreground text-sm tracking-[-0.01em] md:hidden">
            {title}
          </span>
        </div>
      </div>

      <SignOutButton onSignOut={handleSignOut} />
    </header>
  )
}
