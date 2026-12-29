"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@workspace/ui/components/chart"
import { type ReactNode, useId } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Label,
  LabelList,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

/** Takes YYYY-MM and never shifts it across a time zone. */
export function formatMonth(month: string, year?: "numeric") {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "short",
    year,
    timeZone: "UTC",
  })
}

export function ChartCard({
  title,
  description,
  empty,
  children,
}: {
  title: string
  description: string
  /** Shown in place of the chart when there is nothing to draw. */
  empty?: string | false
  children: ReactNode
}) {
  return (
    <Card size="sm" className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="text-xs">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="grid h-60 place-items-center text-center text-muted-foreground text-sm">
            {empty}
          </p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

export function MonthlyTrend({
  points,
  label,
  formatValue,
}: {
  points: { month: string; value: number }[]
  label: string
  formatValue: (value: number) => string
}) {
  const gradientId = `trend-${useId()}`
  const config = {
    value: { label, color: "var(--chart-1)" },
  } satisfies ChartConfig

  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full">
      <AreaChart
        accessibilityLayer
        data={points}
        margin={{ top: 8, right: 12, left: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-value)"
              stopOpacity={0.28}
            />
            <stop
              offset="100%"
              stopColor="var(--color-value)"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="month"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(month) => formatMonth(month)}
        />
        <YAxis
          width={76}
          tickLine={false}
          axisLine={false}
          tickCount={4}
          tickFormatter={(value) => formatValue(Number(value))}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(month) => formatMonth(String(month), "numeric")}
              formatter={(value) => (
                <TooltipLine label={label} value={formatValue(Number(value))} />
              )}
            />
          }
        />
        <Area
          dataKey="value"
          type="linear"
          stroke="var(--color-value)"
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ChartContainer>
  )
}

/** Largest first, each with its figure at the end of the bar. */
export function RankedBars({
  items,
  label,
  formatValue,
}: {
  items: { name: string; value: number }[]
  label: string
  formatValue: (value: number) => string
}) {
  const config = {
    value: { label, color: "var(--chart-1)" },
  } satisfies ChartConfig

  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full">
      <BarChart
        accessibilityLayer
        layout="vertical"
        data={items}
        margin={{ top: 0, right: 84, bottom: 0, left: 0 }}
        maxBarSize={20}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={124}
          tickLine={false}
          axisLine={false}
          tickFormatter={shorten}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <TooltipLine label={label} value={formatValue(Number(value))} />
              )}
            />
          }
        />
        <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]}>
          <LabelList
            dataKey="value"
            position="right"
            className="fill-foreground"
            fontSize={12}
            formatter={(value) => formatValue(Number(value))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

const SLICE_COLORS = [1, 2, 3, 4, 5].map((step) => `var(--chart-${step})`)
const REST_COLOR = "var(--muted-foreground)"

/** Shares of a total, largest first, with the total in the middle. */
export function Donut({
  items,
  totalLabel,
  formatValue,
}: {
  items: { name: string; value: number }[]
  totalLabel: string
  formatValue: (value: number) => string
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const ranked = items
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
  const rest = ranked.slice(SLICE_COLORS.length)
  const slices = ranked
    .slice(0, SLICE_COLORS.length)
    .map((item, index) => ({ ...item, fill: SLICE_COLORS[index] }))
  if (rest.length)
    slices.push({
      name: "Everything else",
      value: rest.reduce((sum, item) => sum + item.value, 0),
      fill: REST_COLOR,
    })

  return (
    <div className="flex min-h-60 flex-wrap items-center justify-center gap-x-8 gap-y-4">
      <ChartContainer config={{}} className="aspect-square h-52 shrink-0">
        <PieChart accessibilityLayer>
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(value, name) => (
                  <TooltipLine
                    label={name}
                    value={formatValue(Number(value))}
                  />
                )}
              />
            }
          />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={slices.length > 1 ? 2 : 0}
          >
            <Label
              position="center"
              content={({ viewBox }) => {
                if (!(viewBox && "cx" in viewBox)) return null
                const { cx, cy = 0 } = viewBox
                return (
                  <text x={cx} textAnchor="middle">
                    <tspan
                      x={cx}
                      y={cy}
                      className="fill-foreground font-heading font-medium text-lg"
                    >
                      {formatValue(total)}
                    </tspan>
                    <tspan
                      x={cx}
                      y={cy + 18}
                      className="fill-muted-foreground text-xs"
                    >
                      {totalLabel}
                    </tspan>
                  </text>
                )
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="grid min-w-48 flex-1 gap-2.5 text-sm">
        {slices.map((slice) => (
          <li key={slice.name} className="flex items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ background: slice.fill }}
            />
            <span className="min-w-0 truncate" title={slice.name}>
              {slice.name}
            </span>
            <span className="ml-auto font-medium tabular-nums">
              {formatValue(slice.value)}
            </span>
            <span className="w-10 text-right text-muted-foreground text-xs tabular-nums">
              {formatShare(slice.value / total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A share too small to round up still shows as something. */
function formatShare(share: number) {
  return share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`
}

export function TooltipLine({
  label,
  value,
  color,
}: {
  label: ReactNode
  value: string
  color?: string
}) {
  return (
    <>
      {color ? (
        <span
          className="size-2.5 shrink-0 rounded-[2px]"
          style={{ background: color }}
        />
      ) : null}
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-medium tabular-nums">{value}</span>
    </>
  )
}

/** Keeps a long name on one axis line; the tooltip has it in full. */
function shorten(name: string) {
  return name.length > 17 ? `${name.slice(0, 16)}…` : name
}
