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

import { formatCompactCurrency } from "@/lib/format-currency"

export type AdminSpendChartPoint = {
  month: string
  spentCents: number
  budgetCents: number
}

const chartConfig = {
  budgetCents: {
    color: "color-mix(in oklch, var(--primary) 18%, transparent)",
    label: "Budget",
  },
  spentCents: {
    color: "var(--primary)",
    label: "Spent",
  },
} satisfies ChartConfig

export function SpendBarChart({
  data,
  currency,
}: {
  data: AdminSpendChartPoint[]
  currency: string
}) {
  const totalSpentCents = data.reduce(
    (total, point) => total + point.spentCents,
    0
  )
  const totalBudgetCents = data.reduce(
    (total, point) => total + point.budgetCents,
    0
  )
  const averageSpendCents = data.length > 0 ? totalSpentCents / data.length : 0
  const peak = data.reduce<AdminSpendChartPoint | undefined>(
    (peakPoint, point) =>
      !peakPoint || point.spentCents > peakPoint.spentCents ? point : peakPoint,
    undefined
  )

  return (
    <Card size="sm" className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="font-normal text-muted-foreground text-xs">
          Budget spend
        </CardTitle>
        <p className="font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-8">
          {formatCompactCurrency(totalSpentCents, currency)}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
          <MicroMetric
            label="Average / project"
            value={formatCompactCurrency(averageSpendCents, currency)}
          />
          <MicroMetric
            label="Budget used"
            value={`${Math.round((totalSpentCents / Math.max(totalBudgetCents, 1)) * 100)}%`}
          />
          <MicroMetric label="Peak project" value={peak?.month ?? "—"} />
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
                `${Math.round(Number(value) / 100_000_000)}M`
              }
            />
            <ChartTooltip
              content={<ChartTooltipContent hideLabel />}
              formatter={(value) =>
                formatCompactCurrency(Number(value), currency)
              }
            />
            <Bar
              dataKey="budgetCents"
              fill="var(--color-budgetCents)"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="spentCents"
              fill="var(--color-spentCents)"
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
