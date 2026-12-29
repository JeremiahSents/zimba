import type { ReportsPageData } from "@/core/reports/service"
import { formatMoney } from "@/lib/format"

const money = (cents: number) => formatMoney(cents / 100)
const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`

/** Spending and wages for the chosen period, without counting paid wages twice. */
export function ReportSummary({
  report,
}: {
  report: NonNullable<ReportsPageData["report"]>
}) {
  const { payroll } = report
  if (!payroll) return null
  const { days, advanceCents } = payroll.totals
  const metrics = [
    {
      label: "Spent",
      value: money(report.spentCents),
      detail: "Every expense, including wages paid",
    },
    {
      label: "Wages paid",
      value: money(payroll.paidInSpendCents),
      detail: payroll.paidOutsideCents
        ? `In spent. ${money(payroll.paidOutsideCents)} more was paid outside this period`
        : "Already counted in spent",
    },
    {
      label: "Wages not paid yet",
      value: money(payroll.unpaidCents),
      detail: `Not in spent. Together: ${money(payroll.spentWithUnpaidCents)}`,
    },
    {
      label: "Crew",
      value: plural(payroll.workers.length, "worker"),
      detail: `${plural(days, "day")} on ${plural(payroll.runs.length, "pay run")}${advanceCents ? `, ${money(advanceCents)} in advances` : ""}`,
    },
  ]
  return (
    <div className="border-border border-t p-5">
      <h3 className="font-medium text-sm">
        {report.projectName}
        <span className="font-normal text-muted-foreground">
          {" "}
          · {report.periodLabel}
        </span>
      </h3>
      <dl className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="text-muted-foreground text-sm">{metric.label}</dt>
            <dd className="mt-1 font-heading text-xl tabular-nums tracking-[-0.03em]">
              {metric.value}
            </dd>
            <dd className="mt-1 text-muted-foreground text-xs">
              {metric.detail}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
