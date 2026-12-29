"use client"

import { Menu } from "@base-ui/react/menu"
import {
  Logout03Icon,
  Settings02Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"
import { useSidebar } from "@workspace/ui/components/sidebar"
import type { ReactElement } from "react"

const itemClassName =
  "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors data-highlighted:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

/** The sidebar footer row: who is signed in, with settings and sign out behind it. */
export function AccountMenu({
  name,
  image,
  detail,
  initials,
  settingsLink,
  onSignOut,
}: {
  name: string
  image: string | null
  detail: string
  initials: string
  /** The app's own link element, so this package stays free of a router. */
  settingsLink: ReactElement
  onSignOut: () => void
}) {
  const { state, isMobile } = useSidebar()
  const collapsed = state === "collapsed" && !isMobile

  return (
    <Menu.Root>
      <Menu.Trigger
        suppressHydrationWarning
        aria-label={`Account menu for ${name}`}
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-md px-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
      >
        <Avatar className="size-6 shrink-0">
          {image ? <AvatarImage src={image} alt="" /> : null}
          <AvatarFallback className="bg-primary/10 font-medium text-[10px] text-primary dark:text-sidebar-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        {collapsed ? null : (
          <>
            <span
              title={name}
              className="min-w-0 flex-1 truncate text-sidebar-foreground/80 text-sm"
            >
              {name}
            </span>
            <HugeiconsIcon
              icon={UnfoldMoreIcon}
              strokeWidth={1.5}
              className="size-4 shrink-0 text-sidebar-foreground/45"
            />
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          align="start"
          side={collapsed ? "right" : "top"}
          sideOffset={6}
          className="isolate z-50 outline-none"
        >
          <Menu.Popup className="w-56 origin-(--transform-origin) rounded-lg bg-popover p-1 text-popover-foreground shadow-lg outline-none ring-1 ring-foreground/10 transition data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0">
            <div className="px-2 py-1.5">
              <p className="truncate font-medium text-sm">{name}</p>
              <p className="truncate text-muted-foreground text-xs">{detail}</p>
            </div>
            <div className="-mx-1 my-1 h-px bg-border" />
            <Menu.Item className={itemClassName} render={settingsLink}>
              <HugeiconsIcon icon={Settings02Icon} strokeWidth={1.5} />
              Settings
            </Menu.Item>
            <Menu.Item className={itemClassName} onClick={onSignOut}>
              <HugeiconsIcon icon={Logout03Icon} strokeWidth={1.5} />
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
