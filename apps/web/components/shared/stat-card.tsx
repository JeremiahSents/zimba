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
  icon?: IconSvgElement
  className?: string
}) {
  return (
    <Card className={cn("gap-0 py-0", className)}>
      <div className="p-4">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          {icon ? (
            <HugeiconsIcon
              icon={icon}
              strokeWidth={1.5}
              className="size-3.5 shrink-0"
            />
          ) : null}
          <p className="truncate text-xs">{label}</p>
        </div>
        <p className="mt-2 break-words font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] tracking-[-0.03em] sm:text-2xl sm:leading-8">
          {value}
        </p>
        {detail && (
          <p className="mt-0.5 text-muted-foreground text-xs">{detail}</p>
        )}
      </div>
    </Card>
  )
}
