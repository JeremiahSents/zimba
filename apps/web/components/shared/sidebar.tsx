"use client"

import {
  LayoutAlignLeftIcon,
  LayoutAlignRightIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AccountMenu } from "@workspace/ui/components/account-menu"
import { Button } from "@workspace/ui/components/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@workspace/ui/components/sidebar"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import type { ComponentProps } from "react"
import {
  buildWorkspaceHref,
  dashboardNavigationGroups,
  getWorkspaceSlug,
  isDashboardRouteActive,
} from "@/components/shared/dashboard-navigation"
import { GrantBanner } from "@/components/shared/grant-banner"
import {
  formatRole,
  getInitials,
  useWorkspace,
} from "@/components/shared/workspace-context"
import { WorkspaceSwitcher } from "@/components/shared/workspace-switcher"
import { authClient } from "@/lib/auth-client"

export function DashboardSidebar() {
  const pathname = usePathname()
  const slug = getWorkspaceSlug(pathname) ?? ""

  return (
    <Sidebar
      collapsible="icon"
      variant="inset"
      className="!border-r-0 bg-transparent group-data-[collapsible=icon]:bg-transparent"
    >
      <SidebarHeader className="p-2 pb-1">
        <div className="flex h-9 items-center gap-1">
          <div className="min-w-0 flex-1">
            <WorkspaceSwitcher />
          </div>
          <DashboardSidebarToggle
            aria-label="Collapse navigation"
            className="shrink-0 text-sidebar-foreground/55 hover:text-sidebar-foreground group-data-[collapsible=icon]:hidden"
            icon="close"
          />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-3 pt-2">
        {dashboardNavigationGroups.map((group) => (
          <SidebarGroup key={group.label ?? "main"} className="px-2 py-0">
            {group.label ? (
              <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
                {group.label}
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={isDashboardRouteActive(
                        pathname,
                        slug,
                        item.segment
                      )}
                      render={
                        <Link href={buildWorkspaceHref(slug, item.segment)}>
                          <HugeiconsIcon icon={item.icon} strokeWidth={1.5} />
                          <span>{item.title}</span>
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-2 pt-1">
        <GrantBanner />
        <UserAccount slug={slug} />
      </SidebarFooter>
    </Sidebar>
  )
}

function UserAccount({ slug }: { slug: string }) {
  const router = useRouter()
  const user = useWorkspace()

  async function handleSignOut() {
    try {
      await authClient.signOut()
    } catch (err) {
      console.error("Sign out error:", err)
    }
    router.push("/login")
    router.refresh()
  }

  return (
    <AccountMenu
      name={user.name}
      image={user.image ?? null}
      initials={getInitials(user.name)}
      detail={`${formatRole(user.role)} · ${user.organizationName}`}
      settingsLink={<Link href={buildWorkspaceHref(slug, "settings")} />}
      onSignOut={handleSignOut}
    />
  )
}

export function DashboardSidebarToggle({
  className,
  icon,
  ...props
}: ComponentProps<typeof Button> & {
  icon: "open" | "close"
}) {
  const { toggleSidebar } = useSidebar()

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={toggleSidebar}
      className={className}
      {...props}
    >
      <HugeiconsIcon
        icon={icon === "open" ? LayoutAlignRightIcon : LayoutAlignLeftIcon}
        strokeWidth={2}
      />
      <span className="sr-only">Toggle sidebar</span>
    </Button>
  )
}
