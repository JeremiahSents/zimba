import { StyleSheet, View } from "@react-pdf/renderer"
import { Badge } from "../components/pdfx/badge/pdfx-badge"
import { KeyValue } from "../components/pdfx/key-value/pdfx-key-value"
import { PageHeader } from "../components/pdfx/page-header/pdfx-page-header"
import { Section } from "../components/pdfx/section/pdfx-section"
import { Text } from "../components/pdfx/text/pdfx-text"
import { formatDocumentDate, formatMethod } from "../format"
import { usePdfxTheme } from "../lib/pdfx-theme-context"
import type { PayRunHeader } from "../types"

/** The page margins and section headings shared by the wage and report documents. */
export function usePageStyles() {
  const theme = usePdfxTheme()
  return StyleSheet.create({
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
    section: { marginBottom: theme.spacing.sectionGap },
  })
}

/** Organisation and project on the left, what this is and whether it is paid on the right. */
export function PayRunHeading({
  data,
  kind,
}: {
  data: PayRunHeader
  kind: string
}) {
  const theme = usePdfxTheme()
  const paid = data.status === "paid"
  return (
    <Section
      noWrap
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: theme.spacing.sectionGap,
      }}
    >
      <View style={{ flex: 1, paddingRight: 16 }}>
        <PageHeader
          variant="minimal"
          title={data.organizationName}
          subtitle={data.projectName}
          marginBottom={0}
        />
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <Text
          noMargin
          style={{
            fontSize: 13,
            fontWeight: "bold",
            color: theme.colors.primary,
          }}
        >
          {kind}
        </Text>
        <Text variant="xs" noMargin>
          {data.periodLabel}
        </Text>
        <Badge
          label={paid ? "Paid" : "Draft · not paid"}
          variant={paid ? "success" : "warning"}
          style={{ alignSelf: "flex-end" }}
        />
      </View>
    </Section>
  )
}

export function PaymentDetails({ data }: { data: PayRunHeader }) {
  const styles = usePageStyles()
  const { payment } = data
  if (!payment) return null
  return (
    <Section noWrap style={styles.section}>
      <Text style={styles.heading} noMargin>
        Payment
      </Text>
      <KeyValue
        size="sm"
        items={[
          { key: "Paid on", value: formatDocumentDate(payment.paidAt) },
          { key: "Method", value: formatMethod(payment.method) },
          { key: "Reference", value: payment.reference ?? "—" },
          { key: "Recorded by", value: payment.paidBy ?? "—" },
        ]}
      />
    </Section>
  )
}
