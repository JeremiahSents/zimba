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
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

export type AdminUtilizationChartPoint = {
  month: string
  utilization: number
}

const chartConfig = {
  utilization: {
    color: "var(--primary)",
    label: "Utilization",
  },
} satisfies ChartConfig

function formatPercent(value: number) {
  return `${Math.round(value)}%`
}

export function UtilizationAreaChart({
  data,
}: {
  data: AdminUtilizationChartPoint[]
}) {
  const currentUtilization = data.at(-1)?.utilization ?? 0
  const startingUtilization = data[0]?.utilization ?? 0
  const utilizationChange = currentUtilization - startingUtilization
  const highestUtilization = Math.max(
    0,
    ...data.map((point) => point.utilization)
  )

  return (
    <Card size="sm" className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="font-normal text-muted-foreground text-xs">
          Budget utilization
        </CardTitle>
        <p className="font-heading text-xl tabular-nums leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-8">
          {formatPercent(currentUtilization)}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
          <MicroMetric
            label="Period change"
            value={`${utilizationChange >= 0 ? "+" : ""}${formatPercent(utilizationChange)}`}
          />
          <MicroMetric
            label="Period high"
            value={formatPercent(highestUtilization)}
          />
        </div>
      </CardHeader>
      <CardContent className="mt-auto pb-4">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <AreaChart
            accessibilityLayer
            data={data}
            margin={{ left: 12, right: 12, top: 20 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <defs>
              <linearGradient id="fillUtilization" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-utilization)"
                  stopOpacity={0.35}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-utilization)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <Area
              dataKey="utilization"
              type="monotone"
              fill="url(#fillUtilization)"
              stroke="var(--color-utilization)"
              strokeWidth={1.75}
              activeDot={{ r: 4 }}
              dot={false}
            />
          </AreaChart>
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
