"use client"

import { Logout03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useSidebar } from "@workspace/ui/components/sidebar"
import { useState } from "react"
import { useWorkspace } from "@/components/shared/workspace-context"
import { exitWorkspaceGrantAction } from "@/core/auth/grant-actions"

/**
 * Shown in the sidebar footer while platform staff are acting on a customer
 * workspace through a grant. Renders nothing for ordinary members.
 */
export function GrantBanner() {
  const user = useWorkspace()
  const { state } = useSidebar()
  const [exiting, setExiting] = useState(false)

  if (!user.viaGrant) return null

  async function handleExit() {
    setExiting(true)
    await exitWorkspaceGrantAction()
  }

  if (state === "collapsed") {
    return (
      <button
        type="button"
        onClick={handleExit}
        disabled={exiting}
        aria-label={`Exit staff access to ${user.organizationName}`}
        title={`Staff access · Exit ${user.organizationName}`}
        className="mx-auto grid size-8 place-items-center rounded-full bg-warning/10 text-warning outline-none transition-colors hover:bg-warning/15 disabled:opacity-50"
      >
        <HugeiconsIcon
          icon={Logout03Icon}
          strokeWidth={1.8}
          className="size-4"
        />
      </button>
    )
  }

  return (
    <div className="mb-2 rounded-xl border border-warning/20 bg-warning/10 p-2.5">
      <p className="font-medium text-warning text-xs leading-snug">
        Staff access
      </p>
      <p className="mt-0.5 text-warning text-xs leading-snug">
        Actions are recorded against your account.
      </p>
      <button
        type="button"
        onClick={handleExit}
        disabled={exiting}
        className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-warning px-2.5 py-1.5 font-medium text-white text-xs outline-none transition-colors hover:bg-warning disabled:opacity-50"
      >
        <HugeiconsIcon
          icon={Logout03Icon}
          strokeWidth={1.8}
          className="size-3.5"
        />
        {exiting ? "Exiting…" : "Exit workspace"}
      </button>
    </div>
  )
}
