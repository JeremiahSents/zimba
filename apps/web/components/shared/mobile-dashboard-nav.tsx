"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  buildWorkspaceHref,
  getWorkspaceSlug,
  isDashboardRouteActive,
  mobilePrimaryNavigation,
} from "@/components/shared/dashboard-navigation"

export function MobileDashboardNav() {
  const pathname = usePathname()
  const slug = getWorkspaceSlug(pathname) ?? ""

  return (
    <nav
      aria-label="Dashboard navigation"
      className="fixed right-2 bottom-[var(--navbar-offset)] left-2 z-40 mx-auto h-[var(--navbar-height)] max-w-[440px] rounded-[22px] bg-card/95 p-2 shadow-lg ring-1 ring-foreground/10 backdrop-blur-xl sm:right-3 sm:left-3 md:hidden"
    >
      <div className="grid h-full grid-cols-4 gap-1">
        {mobilePrimaryNavigation.map((item) => {
          const active = isDashboardRouteActive(pathname, slug, item.segment)
          return (
            <Link
              key={item.title}
              href={buildWorkspaceHref(slug, item.segment)}
              aria-label={item.title}
              aria-current={active ? "page" : undefined}
              className="group/nav-item relative flex min-h-11 min-w-0 items-center justify-center rounded-2xl px-1 font-medium text-[11px] text-muted-foreground outline-none transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring/45 active:scale-[0.97] data-[active=true]:bg-muted data-[active=true]:text-foreground"
              data-active={active}
            >
              <span className="grid size-7 shrink-0 -translate-y-1.5 place-items-center rounded-full transition-[color,background-color] duration-150 ease-out motion-reduce:transition-none">
                <HugeiconsIcon
                  icon={item.icon}
                  strokeWidth={active ? 2.2 : 1.8}
                  className="size-4"
                />
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 bottom-1.5 truncate text-center leading-none"
              >
                {item.title}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
