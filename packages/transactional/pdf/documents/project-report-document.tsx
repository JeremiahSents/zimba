import { Document, Page, StyleSheet } from "@react-pdf/renderer"
import { DataTable } from "../components/pdfx/data-table/pdfx-data-table"
import { KeyValue } from "../components/pdfx/key-value/pdfx-key-value"
import { PageFooter } from "../components/pdfx/page-footer/pdfx-page-footer"
import { PageHeader } from "../components/pdfx/page-header/pdfx-page-header"
import { Section } from "../components/pdfx/section/pdfx-section"
import { Text } from "../components/pdfx/text/pdfx-text"
import { formatDocumentDate, formatMethod, formatMoney } from "../format"
import { PdfxThemeProvider, usePdfxTheme } from "../lib/pdfx-theme-context"
import type { ProjectReportData } from "../types"

export function ProjectReportDocument({ data }: { data: ProjectReportData }) {
  return (
    <PdfxThemeProvider>
      <ProjectReportContent data={data} />
    </PdfxThemeProvider>
  )
}

function ProjectReportContent({ data }: { data: ProjectReportData }) {
  const theme = usePdfxTheme()
  const money = (cents: number) => formatMoney(cents, data.currency)
  const styles = StyleSheet.create({
    page: {
      paddingTop: theme.spacing.page.marginTop,
      paddingBottom: theme.spacing.page.marginBottom,
      paddingLeft: theme.spacing.page.marginLeft,
      paddingRight: theme.spacing.page.marginRight,
      backgroundColor: theme.colors.background,
    },
    heading: {
      fontSize: 11,
      fontWeight: "bold",
      color: theme.colors.primary,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 6,
    },
  })
  return (
    <Document title={`${data.projectName} report · ${data.periodLabel}`}>
      <Page size="A4" style={styles.page}>
        <PageHeader
          variant="minimal"
          title={data.projectName}
          subtitle={`${data.organizationName} · ${data.location} · ${data.periodLabel}`}
        />
        <Section noWrap style={{ marginBottom: theme.spacing.sectionGap }}>
          <KeyValue
            size="sm"
            items={[
              { key: "Budget", value: money(data.budgetCents) },
              { key: "Spent in period", value: money(data.spentCents) },
              { key: "Paid in period", value: money(data.paidCents) },
              {
                key: "Generated",
                value: formatDocumentDate(data.generatedAt),
              },
            ]}
          />
        </Section>
        {data.lines ? (
          <Section style={{ marginBottom: theme.spacing.sectionGap }}>
            <Text style={styles.heading} noMargin>
              Budget vs spent by line
            </Text>
            <DataTable
              size="compact"
              columns={[
                { key: "name", header: "Line", width: "46%" },
                { key: "budget", header: "Budget", align: "right" },
                { key: "spent", header: "Spent", align: "right" },
                { key: "used", header: "Used", align: "right" },
              ]}
              data={data.lines.map((l) => ({
                name: l.name,
                budget: money(l.budgetCents),
                spent: money(l.spentCents),
                used: l.budgetCents
                  ? `${Math.round((100 * l.spentCents) / l.budgetCents)}%`
                  : "—",
              }))}
            />
          </Section>
        ) : null}
        {data.expenses ? (
          <Section style={{ marginBottom: theme.spacing.sectionGap }}>
            <Text style={styles.heading} noMargin>
              Expenses
            </Text>
            {data.expenses.length ? (
              <DataTable
                size="compact"
                columns={[
                  { key: "date", header: "Date", width: "16%" },
                  { key: "supplier", header: "Supplier", width: "22%" },
                  { key: "description", header: "Items", width: "30%" },
                  { key: "amount", header: "Amount", align: "right" },
                  { key: "paid", header: "Paid", align: "right" },
                ]}
                data={data.expenses.map((e) => ({
                  date: formatDocumentDate(e.date),
                  supplier: e.supplier,
                  description: e.description,
                  amount: money(e.amountCents),
                  paid: money(e.paidCents),
                }))}
              />
            ) : (
              <Text variant="sm">No expenses in this period.</Text>
            )}
          </Section>
        ) : null}
        {data.payments ? (
          <Section style={{ marginBottom: theme.spacing.sectionGap }}>
            <Text style={styles.heading} noMargin>
              Payments
            </Text>
            {data.payments.length ? (
              <DataTable
                size="compact"
                columns={[
                  { key: "date", header: "Date", width: "18%" },
                  { key: "payee", header: "Paid to", width: "28%" },
                  { key: "method", header: "Method", width: "18%" },
                  { key: "reference", header: "Reference", width: "16%" },
                  { key: "amount", header: "Amount", align: "right" },
                ]}
                data={data.payments.map((p) => ({
                  date: formatDocumentDate(p.date),
                  payee: p.payee,
                  method: formatMethod(p.method),
                  reference: p.reference ?? "—",
                  amount: money(p.amountCents),
                }))}
              />
            ) : (
              <Text variant="sm">No payments in this period.</Text>
            )}
          </Section>
        ) : null}
        {data.payroll ? (
          <Section style={{ marginBottom: theme.spacing.sectionGap }}>
            <Text style={styles.heading} noMargin>
              Payroll
            </Text>
            {data.payroll.length ? (
              <DataTable
                size="compact"
                columns={[
                  { key: "period", header: "Week", width: "40%" },
                  { key: "workers", header: "Workers", align: "right" },
                  { key: "net", header: "Wages", align: "right" },
                  { key: "status", header: "Status", align: "right" },
                ]}
                data={data.payroll.map((r) => ({
                  period: r.period,
                  workers: String(r.workers),
                  net: money(r.netCents),
                  status: r.status,
                }))}
              />
            ) : (
              <Text variant="sm">No pay runs in this period.</Text>
            )}
          </Section>
        ) : null}
        <PageFooter
          leftText={`${data.organizationName} · ${data.projectName}`}
          rightText="Generated by Zimba"
          sticky
          pagePadding={theme.spacing.page.marginLeft}
        />
      </Page>
    </Document>
  )
}
