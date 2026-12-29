"use client"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@workspace/ui/components/chart"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { formatCurrency } from "@/lib/format"
import type { SpendChartPoint } from "@/lib/types"

const chartConfig = {
  budget: {
    color: "color-mix(in oklch, var(--primary) 18%, transparent)",
    label: "Budget",
  },
  spent: {
    color: "var(--primary)",
    label: "Spent",
  },
} satisfies ChartConfig

export function SpendBarChart({ data }: { data: SpendChartPoint[] }) {
  const totalSpent = data.reduce((total, point) => total + point.spent, 0)
  const totalBudget = data.reduce((total, point) => total + point.budget, 0)
  const averageSpend = data.length > 0 ? totalSpent / data.length : 0
  const peakMonth = data.reduce<SpendChartPoint | undefined>(
    (peak, point) => (!peak || point.spent > peak.spent ? point : peak),
    undefined
  )

  return (
    <Card size="sm" className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="font-normal text-muted-foreground text-xs">
          Budget spend
        </CardTitle>
        <p className="font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-8">
          {formatCurrency(totalSpent)}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
          <MicroMetric
            label="Average / month"
            value={formatCurrency(averageSpend)}
          />
          <MicroMetric
            label="Budget used"
            value={`${Math.round((totalSpent / Math.max(totalBudget, 1)) * 100)}%`}
          />
          <MicroMetric label="Peak month" value={peakMonth?.month ?? "—"} />
        </div>
      </CardHeader>
      <CardContent className="mt-auto pb-4">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <BarChart
            accessibilityLayer
            data={data}
            margin={{ top: 16, right: 8, left: 0 }}
            maxBarSize={28}
            barGap={3}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <YAxis
              width={40}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) =>
                `${Math.round(Number(value) / 1_000_000)}M`
              }
            />
            <ChartTooltip
              content={<ChartTooltipContent hideLabel />}
              formatter={(value) => formatCurrency(Number(value))}
            />
            <Bar
              dataKey="budget"
              fill="var(--color-budget)"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="spent"
              fill="var(--color-spent)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function MicroMetric({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-muted-foreground text-xs">
      {label}{" "}
      <span className="font-medium text-foreground tabular-nums">{value}</span>
    </p>
  )
}
