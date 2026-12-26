import { Page } from "@react-pdf/renderer"
import { DataTable } from "../components/pdfx/data-table/pdfx-data-table"
import { KeyValue } from "../components/pdfx/key-value/pdfx-key-value"
import { PageFooter } from "../components/pdfx/page-footer/pdfx-page-footer"
import { PageHeader } from "../components/pdfx/page-header/pdfx-page-header"
import { Section } from "../components/pdfx/section/pdfx-section"
import { Text } from "../components/pdfx/text/pdfx-text"
import {
  formatAmount,
  formatDays,
  formatDocumentDate,
  formatMethod,
  formatMoney,
} from "../format"
import { usePdfxTheme } from "../lib/pdfx-theme-context"
import type { ProjectReportData, ReportPayroll, WageTotals } from "../types"
import { usePageStyles } from "./pay-run-parts"

/** Keeps wages already inside the period's spending apart from wages still owed. */
export function ReportWagesSummary({
  payroll,
  currency,
}: {
  payroll: ReportPayroll
  currency: string
}) {
  const theme = usePdfxTheme()
  const styles = usePageStyles()
  const money = (cents: number) => formatMoney(cents, currency)
  const strong = { fontWeight: "bold", color: theme.colors.foreground } as const
  return (
    <Section noWrap style={styles.section}>
      <Text style={styles.heading} noMargin>
        Wages and project spending
      </Text>
      <KeyValue
        size="sm"
        divided
        items={[
          {
            key: "Wages paid (already counted in spent)",
            value: money(payroll.paidInSpendCents),
          },
          {
            key: "Wages not paid yet (not counted in spent)",
            value: money(payroll.unpaidCents),
          },
          ...(payroll.paidOutsideCents
            ? [
                {
                  key: "Wages paid outside the period (not counted in spent)",
                  value: money(payroll.paidOutsideCents),
                },
              ]
            : []),
          {
            key: "Spent plus wages not paid yet",
            value: money(payroll.spentWithUnpaidCents),
            keyStyle: strong,
            valueStyle: strong,
          },
        ]}
      />
    </Section>
  )
}

/** A project report's payroll: each run, then what each worker earned. */
export function ReportPayrollPage({
  data,
  payroll,
}: {
  data: ProjectReportData
  payroll: ReportPayroll
}) {
  const theme = usePdfxTheme()
  const styles = usePageStyles()
  const wages = (row: WageTotals) => ({
    days: formatDays(row.days),
    gross: formatAmount(row.grossCents, data.currency),
    advance: formatAmount(row.advanceCents, data.currency),
    net: formatAmount(row.netCents, data.currency),
  })
  const totals = {
    ...wages(payroll.totals),
    days: String(payroll.totals.days),
  }
  return (
    <Page size="A4" orientation="landscape" style={styles.page}>
      <PageHeader
        variant="minimal"
        title="Payroll"
        subtitle={`${data.projectName} · ${data.periodLabel} · amounts in ${data.currency}`}
      />
      <Section style={styles.section}>
        <Text style={styles.heading} noMargin>
          Pay runs
        </Text>
        {payroll.runs.length ? (
          <>
            <Text variant="xs" color="mutedForeground">
              Every run that covers part of the period or was paid in it, shown
              in full.
            </Text>
            <DataTable
              size="compact"
              columns={[
                { key: "period", header: "Period", width: "24%" },
                { key: "line", header: "Budget line", width: "12%" },
                {
                  key: "workers",
                  header: "Workers",
                  align: "right",
                  width: "8.5%",
                },
                { key: "days", header: "Days", align: "right", width: "6%" },
                { key: "gross", header: "Gross", align: "right", width: "10%" },
                {
                  key: "advance",
                  header: "Advances",
                  align: "right",
                  width: "9.5%",
                },
                { key: "net", header: "Net", align: "right", width: "10%" },
                { key: "status", header: "Status", width: "7.5%" },
                { key: "payment", header: "Payment", width: "12.5%" },
              ]}
              data={payroll.runs.map((run) => ({
                period: `${run.periodType === "monthly" ? "Monthly" : "Weekly"} · ${run.periodLabel}`,
                line: run.budgetLineName ?? "—",
                workers: String(run.workers),
                ...wages(run),
                status: run.status === "paid" ? "Paid" : "Draft",
                payment: run.paidAt
                  ? `${formatMethod(run.method ?? "other")}, ${formatDocumentDate(run.paidAt)}`
                  : "—",
              }))}
              footer={{
                period: "Total",
                workers: String(payroll.workers.length),
                ...totals,
              }}
            />
          </>
        ) : (
          <Text variant="sm">No wages in this period.</Text>
        )}
      </Section>
      {payroll.workers.length ? (
        <Section style={styles.section}>
          <Text style={styles.heading} noMargin>
            Workers
          </Text>
          <DataTable
            size="compact"
            columns={[
              { key: "name", header: "Worker", width: "28%" },
              { key: "trade", header: "Trade", width: "18%" },
              { key: "days", header: "Days worked", align: "right" },
              { key: "gross", header: "Gross", align: "right" },
              { key: "advance", header: "Advances", align: "right" },
              { key: "net", header: "Net", align: "right" },
            ]}
            data={payroll.workers.map((worker) => ({
              name: worker.name,
              trade: worker.trade,
              ...wages(worker),
            }))}
            footer={{ name: "Total", ...totals }}
          />
        </Section>
      ) : null}
      <PageFooter
        leftText={`${data.organizationName} · ${data.projectName}`}
        rightText="Generated by Zimba"
        sticky
        pagePadding={theme.spacing.page.marginLeft}
      />
    </Page>
  )
}
