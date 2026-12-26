"use client"

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { addDays, weekStartOf } from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

const weekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
})
const dots = {
  saved: "bg-emerald-500",
  unsaved: "bg-amber-500",
  empty: "bg-transparent",
}

/** Monday to Sunday around `date`, with a dot for days that have marks. */
export function WeekStrip({
  date,
  min,
  max,
  state,
  onChange,
  onWeek,
}: {
  date: string
  min: string
  max: string
  state: (day: string) => keyof typeof dots
  onChange: (day: string) => void
  onWeek: (weeks: number) => void
}) {
  const start = weekStartOf(date)
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Previous week"
        disabled={start <= min}
        onClick={() => onWeek(-1)}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
      </Button>
      <div className="grid flex-1 grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) => {
          const dot = state(day)
          return (
            <button
              key={day}
              type="button"
              disabled={day < min || day > max}
              aria-pressed={day === date}
              aria-label={`${day}${dot === "empty" ? "" : `, ${dot}`}`}
              onClick={() => onChange(day)}
              className={cn(
                "grid justify-items-center gap-0.5 rounded-xl border border-transparent py-2 text-xs hover:bg-muted disabled:pointer-events-none disabled:opacity-40",
                day === date && "border-border bg-card shadow-xs"
              )}
            >
              <span className="text-muted-foreground">
                {weekday.format(new Date(day))}
              </span>
              <span className="font-semibold text-sm tabular-nums">
                {Number(day.slice(8))}
              </span>
              <span className={cn("size-1.5 rounded-full", dots[dot])} />
            </button>
          )
        })}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Next week"
        disabled={addDays(start, 7) > max}
        onClick={() => onWeek(1)}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} />
      </Button>
    </div>
  )
}
