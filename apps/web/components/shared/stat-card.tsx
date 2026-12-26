import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Card } from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"

export function StatCard({
  label,
  value,
  detail,
  icon,
  className,
}: {
  label: string
  value: string
  detail?: string
  icon: IconSvgElement
  className?: string
}) {
  return (
    <Card className={cn("gap-0 py-0", className)}>
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-medium text-muted-foreground text-xs">{label}</p>
          <HugeiconsIcon
            icon={icon}
            strokeWidth={1.7}
            className="size-4 shrink-0 text-primary"
          />
        </div>
        <p className="mt-2 break-words font-heading font-semibold text-lg tracking-tight sm:text-xl">
          {value}
        </p>
        {detail && (
          <p className="mt-1 text-muted-foreground text-xs">{detail}</p>
        )}
      </div>
    </Card>
  )
}
