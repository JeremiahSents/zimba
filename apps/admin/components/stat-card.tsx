import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Sparkline } from "@workspace/ui/components/sparkline"
import { cn } from "@workspace/ui/lib/utils"
import type { ReactNode } from "react"

interface StatCardProps {
  title: string
  value: string | number
  icon?: ReactNode
  description?: string
  /** Small directional micro-indicator, e.g. 30-day movement. */
  trend?: {
    direction: "up" | "down"
    label: string
  }
  /** Recent history of the figure, drawn as a small trend line. */
  series?: number[]
  className?: string
}

export function StatCard({
  title,
  value,
  icon,
  description,
  trend,
  series,
  className,
}: StatCardProps) {
  return (
    <Card data-stat className={cn("gap-0 py-0", className)}>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
          {icon ? (
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-(--tone)/12 text-(--tone)">
              {icon}
            </span>
          ) : null}
          <p className="truncate text-xs">{title}</p>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-8">
            {typeof value === "number" ? value.toLocaleString() : value}
          </p>
          {series ? (
            <Sparkline
              values={series}
              className="text-(--tone) max-sm:hidden"
            />
          ) : null}
        </div>
        <div className="mt-1 flex min-h-5 flex-wrap items-center gap-2">
          {trend ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-xs",
                trend.direction === "up"
                  ? "bg-success/10 text-success"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              <HugeiconsIcon
                icon={
                  trend.direction === "up" ? ArrowUp01Icon : ArrowDown01Icon
                }
                strokeWidth={2.2}
                className="size-3"
              />
              {trend.label}
            </span>
          ) : null}
          {description ? (
            <p className="text-muted-foreground text-xs">{description}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
