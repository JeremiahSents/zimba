"use client"

import type { PlatformMonth } from "@workspace/api"
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@workspace/ui/components/chart"
import {
  ChartCard,
  formatMonth,
  MonthlyTrend,
  TooltipLine,
} from "@workspace/ui/components/insight-charts"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { formatCompactCurrency } from "@/lib/format-currency"

const GROWTH = {
  projects: { label: "New projects", color: "var(--chart-1)" },
  organizations: { label: "New organizations", color: "var(--chart-2)" },
} satisfies ChartConfig

export function OverviewCharts({ months }: { months: PlatformMonth[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Revenue"
        description="Subscription payments received each month"
        empty={
          months.every((month) => month.revenueCents === 0) &&
          "No payments received in the last 12 months."
        }
      >
        <MonthlyTrend
          label="Revenue"
          points={months.map(({ month, revenueCents }) => ({
            month,
            value: revenueCents,
          }))}
          formatValue={(value) => formatCompactCurrency(value)}
        />
      </ChartCard>
      <ChartCard
        title="Growth"
        description="Projects and organizations added each month"
      >
        <ChartContainer config={GROWTH} className="aspect-auto h-60 w-full">
          <BarChart
            accessibilityLayer
            data={months}
            margin={{ top: 8, right: 0, left: 0 }}
            maxBarSize={24}
            barGap={2}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(month) => formatMonth(month)}
            />
            <YAxis
              width={32}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickCount={4}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(month) =>
                    formatMonth(String(month), "numeric")
                  }
                  formatter={(value, name) => (
                    <TooltipLine
                      label={GROWTH[name as keyof typeof GROWTH].label}
                      value={String(value)}
                      color={`var(--color-${name})`}
                    />
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar
              dataKey="projects"
              fill="var(--color-projects)"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="organizations"
              fill="var(--color-organizations)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </ChartCard>
    </div>
  )
}
