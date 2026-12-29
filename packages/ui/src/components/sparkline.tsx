import { cn } from "@workspace/ui/lib/utils"
import { useId } from "react"

const WIDTH = 64
const HEIGHT = 32
const PADDING = 2

/**
 * A small trend line beside a figure. It takes the text colour around it and is
 * hidden from screen readers, because the figure already says what matters.
 */
export function Sparkline({
  values,
  className,
}: {
  values: number[]
  className?: string
}) {
  const gradientId = `spark-${useId()}`
  // A flat line at zero is not a trend.
  if (values.length < 2 || values.every((value) => value === 0)) return null

  const min = Math.min(0, ...values)
  const span = Math.max(...values) - min || 1
  const line = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * WIDTH
      const y = PADDING + (1 - (value - min) / span) * (HEIGHT - PADDING * 2)
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden="true"
      className={cn("h-8 w-16 shrink-0 overflow-visible", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`}
        fill={`url(#${gradientId})`}
      />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
