import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { cn } from "@workspace/ui/lib/utils"

export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "bg-primary/10 text-primary",
}: {
  label: string
  value: string
  detail: string
  icon: IconSvgElement
  tone?: string
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
          {label}
        </span>
        <span className={cn("grid size-8 place-items-center rounded-lg", tone)}>
          <HugeiconsIcon icon={icon} strokeWidth={1.8} className="size-4" />
        </span>
      </div>
      <p className="mt-3 font-heading font-semibold text-2xl text-foreground tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-muted-foreground text-xs">{detail}</p>
    </div>
  )
}
