import { cn } from "@workspace/ui/lib/utils"
import { formatMoney } from "@/lib/format"

/** What a budget line has spent, and what these wages would add to it. */
export function BudgetImpact({
  line,
  wages = 0,
}: {
  line: { name: string; budget: number; spent: number }
  wages?: number
}) {
  const after = line.spent + wages
  const over = after - line.budget
  const share = (amount: number) =>
    `${(amount / Math.max(line.budget, after, 1)) * 100}%`
  return (
    <div className="grid gap-2">
      <div className="flex justify-between gap-3 text-xs">
        <span className="font-medium">{line.name}</span>
        <span
          className={cn(
            "tabular-nums",
            over > 0 ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {over > 0
            ? `${formatMoney(over)} over budget`
            : `${formatMoney(-over)} left`}
        </span>
      </div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        <div
          className={over > 0 ? "bg-destructive" : "bg-primary"}
          style={{ width: share(line.spent) }}
        />
        <div
          className={over > 0 ? "bg-destructive/50" : "bg-primary/40"}
          style={{ width: share(wages) }}
        />
      </div>
      <p className="text-muted-foreground text-xs tabular-nums">
        {formatMoney(line.spent)} spent
        {wages ? ` + ${formatMoney(wages)} these wages` : ""} of{" "}
        {formatMoney(line.budget)}
      </p>
    </div>
  )
}
