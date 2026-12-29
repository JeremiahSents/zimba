"use client"

import { Logout03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@workspace/ui/components/button"

/** The topbar's sign-out control, at every width. */
export function SignOutButton({ onSignOut }: { onSignOut: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={onSignOut}
      aria-label="Sign out"
      title="Sign out"
      className="text-muted-foreground"
    >
      <HugeiconsIcon icon={Logout03Icon} strokeWidth={1.5} />
    </Button>
  )
}
