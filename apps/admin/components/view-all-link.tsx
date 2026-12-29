import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"

export function ViewAllLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-primary text-xs hover:underline"
    >
      View all
      <HugeiconsIcon
        icon={ArrowRight01Icon}
        strokeWidth={1.8}
        className="size-3.5"
      />
    </Link>
  )
}
