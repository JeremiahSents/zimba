import { BoneCapture } from "@workspace/ui/components/bones"
import type { ReactNode } from "react"

type AdminDashboardShellProps = {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  /**
   * Marks this page's layout for bone capture. Must match the name the route's
   * loading.tsx replays. Omit on pages that have no loading route.
   */
  boneName?: string
}

export function AdminDashboardShell({
  title,
  description,
  action,
  children,
  boneName,
}: AdminDashboardShellProps) {
  const shell = (
    <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-5 px-4 pt-2 pb-6 sm:px-6 md:gap-6 lg:px-8">
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-heading font-medium text-foreground text-xl leading-7">
              {title}
            </h1>
            {description ? (
              <p className="mt-0.5 max-w-2xl text-muted-foreground text-sm">
                {description}
              </p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      {children}
    </div>
  )

  if (!boneName) return shell

  return <BoneCapture name={boneName}>{shell}</BoneCapture>
}
