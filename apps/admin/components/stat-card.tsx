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
    <Card className={cn("gap-0 py-0", className)}>
      <CardContent className="px-3.5 py-3">
        <div className="flex h-5 items-center gap-2 text-muted-foreground [&>svg:first-child]:size-3.5 [&>svg:first-child]:shrink-0">
          {icon}
          <p className="truncate text-xs">{title}</p>
          {series ? (
            <Sparkline
              values={series}
              className="ml-auto h-5 w-14 text-chart-1"
            />
          ) : null}
        </div>
        <p className="mt-1 break-words font-heading text-lg tabular-nums leading-7 tracking-[-0.02em] sm:text-xl">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
        {trend || description ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {trend ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-1.5 font-medium text-xs",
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
        ) : null}
      </CardContent>
    </Card>
  )
}
