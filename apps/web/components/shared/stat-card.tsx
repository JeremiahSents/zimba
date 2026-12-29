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
    <Card data-stat className={cn("gap-0 py-0", className)}>
      <div className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon ? (
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-(--tone)/12 text-(--tone)">
              <HugeiconsIcon
                icon={icon}
                strokeWidth={1.7}
                className="size-3.5"
              />
            </span>
          ) : null}
          <p className="truncate text-xs">{label}</p>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="min-w-0 break-words font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-8">
            {value}
          </p>
          {series ? (
            <Sparkline
              values={series}
              className="text-(--tone) max-sm:hidden"
            />
          ) : null}
        </div>
        <p className="mt-0.5 min-h-4 text-muted-foreground text-xs">{detail}</p>
      </div>
    </Card>
  )
}
