"use client"

import { LayoutAlignLeftIcon } from "@hugeicons/core-free-icons"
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
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  type AdminNavItem,
  isAdminRouteActive,
  mainNav,
  platformNav,
  settingsNavItem,
} from "@/components/admin-navigation"
import { authClient } from "@/lib/auth-client"

const navGroups: readonly { label?: string; items: readonly AdminNavItem[] }[] =
  [{ items: mainNav }, { label: "Platform", items: platformNav }]

export type AdminSidebarUser = {
  name: string
  image: string | null
  platformRole: string | null
}

function formatPlatformRole(role: string | null): string {
  if (!role) return "Staff"
  return role
    .split("_")
    .map((part, index) =>
      index === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part
    )
    .join(" ")
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export function SuperAdminSidebar({ user }: { user: AdminSidebarUser }) {
  const pathname = usePathname()

  return (
    <Sidebar
      collapsible="icon"
      variant="inset"
      className="!border-r-0 bg-transparent group-data-[collapsible=icon]:bg-transparent"
    >
      <SidebarHeader className="p-2 pb-1">
        <SidebarBrand />
      </SidebarHeader>

      <SidebarContent className="gap-3 pt-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label ?? "main"} className="px-2 py-0">
            {group.label ? (
              <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
                {group.label}
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                      tooltip={item.name}
                      isActive={isAdminRouteActive(pathname, item.href)}
                      render={
                        <Link href={item.href}>
                          <HugeiconsIcon icon={item.icon} strokeWidth={1.5} />
                          <span>{item.name}</span>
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
        <UserAccount user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}

function UserAccount({ user }: { user: AdminSidebarUser }) {
  const router = useRouter()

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
      image={user.image}
      initials={getInitials(user.name)}
      detail={formatPlatformRole(user.platformRole)}
      settingsLink={<Link href={settingsNavItem.href} />}
      onSignOut={handleSignOut}
    />
  )
}

function SidebarBrand() {
  const { toggleSidebar } = useSidebar()

  return (
    <div className="flex h-9 items-center gap-1">
      <Link
        href="/overview"
        className="flex min-w-0 flex-1 items-center gap-1.5 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
      >
        <span className="grid size-7 shrink-0 place-items-center">
          <Image
            src="/logo-landing.png"
            alt="Zimba logo"
            width={24}
            height={24}
            className="size-5 object-contain"
          />
        </span>
        <span className="truncate font-medium text-sidebar-foreground text-sm tracking-[-0.01em] group-data-[collapsible=icon]:hidden">
          Zimba Admin
        </span>
      </Link>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={toggleSidebar}
        aria-label="Collapse navigation"
        className="shrink-0 text-sidebar-foreground/55 hover:text-sidebar-foreground group-data-[collapsible=icon]:hidden"
      >
        <HugeiconsIcon icon={LayoutAlignLeftIcon} strokeWidth={1.5} />
      </Button>
    </div>
  )
}
