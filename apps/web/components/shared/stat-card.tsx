import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Card } from "@workspace/ui/components/card"
import { Sparkline } from "@workspace/ui/components/sparkline"
import { cn } from "@workspace/ui/lib/utils"

export function StatCard({
  label,
  value,
  detail,
  icon,
  series,
  className,
}: {
  label: string
  value: string
  detail?: string
  icon?: IconSvgElement
  /** Recent history of the figure, drawn as a small trend line. */
  series?: number[]
  className?: string
}) {
  return (
    <Card className={cn("gap-0 py-0", className)}>
      <div className="px-3.5 py-3">
        <div className="flex h-5 items-center gap-2 text-muted-foreground">
          {icon ? (
            <HugeiconsIcon
              icon={icon}
              strokeWidth={1.7}
              className="size-3.5 shrink-0"
            />
          ) : null}
          <p className="truncate text-xs">{label}</p>
          {series ? (
            <Sparkline
              values={series}
              className="ml-auto h-5 w-14 text-chart-1"
            />
          ) : null}
        </div>
        <p className="mt-1 break-words font-heading text-lg tabular-nums leading-7 tracking-[-0.02em] sm:text-xl">
          {value}
        </p>
        {detail ? (
          <p className="text-muted-foreground text-xs">{detail}</p>
        ) : null}
      </div>
    </Card>
  )
}
