import Download from "@hugeicons/core-free-icons/Download04Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import {
  formatReceiptNumber,
  periodName,
  weekStartOf,
  whoText,
} from "@workspace/api/schemas"
import { router } from "expo-router"
import { useMemo, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { DashboardList, Pills, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { day, label } from "@/lib/format"
import { today } from "@/lib/ledger"
import { sharePayRunPdf, sharePdf } from "@/lib/share-pdf"

type Doc = {
  key: string
  kind: "Receipts" | "Vouchers" | "Pay runs"
  title: string
  detail: string
  date: string
  share: () => Promise<void>
}
const kinds = ["All", "Receipts", "Vouchers", "Pay runs"]

export default function Documents() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const [kind, setKind] = useState("All")
  const { run, busy, error } = useSubmission()
  const docs = useMemo(() => {
    const number = (id: string) =>
      formatReceiptNumber({ fallbackId: id, organizationName: data.name })
        .split("-")
        .pop()
    const payRuns = payroll.data?.payRuns ?? []
    const payRunExpenses = new Set(payRuns.map((r) => r.expenseId))
    const projects = new Map(data.projects.map((q) => [q.id, q.name]))
    const receipts: Doc[] = []
    const vouchers: Doc[] = []
    for (const e of data.expenses) {
      if (e.source !== "expense" || payRunExpenses.has(e.id)) continue
      receipts.push({
        key: `r-${e.id}`,
        kind: "Receipts",
        title: `Receipt #${number(e.id)} · ${e.supplier}`,
        detail: `${e.projectName} · ${e.amount.toLocaleString("en-US")}`,
        date: e.date,
        share: () => sharePdf(data.slug, e.id),
      })
      for (const pay of e.payments)
        vouchers.push({
          key: `v-${pay.id}`,
          kind: "Vouchers",
          title: `Voucher · ${e.supplier}`,
          detail: `${label(pay.method)} · ${pay.amount.toLocaleString("en-US")}`,
          date: pay.date,
          share: () => sharePdf(data.slug, pay.id, true),
        })
    }
    const runs = payRuns
      .filter((r) => r.status === "paid")
      .map((r): Doc => {
        const project = projects.get(r.projectId)
        return {
          key: `p-${r.id}`,
          kind: "Pay runs",
          title: `${r.salaryWorkerId ? "Salary" : "Payroll"} · ${periodName(r)} · ${project ?? "Removed project"}`,
          detail: `Payroll sheet · ${whoText({ workers: r.lines.length, run: r }, payroll.data?.workers ?? [])}`,
          date: r.paidAt ?? r.periodEnd,
          share: () => sharePayRunPdf(data.slug, r, project),
        }
      })
    return [...receipts, ...vouchers, ...runs].sort((x, y) =>
      y.date.localeCompare(x.date)
    )
  }, [data, payroll.data])
  const week = weekStartOf(today())
  const sections = useMemo(() => {
    const shown = docs.filter((d) => kind === "All" || d.kind === kind)
    return [
      {
        key: "week",
        title: "This week",
        data: shown.filter((d) => d.date.slice(0, 10) >= week),
      },
      {
        key: "earlier",
        title: "Earlier",
        data: shown.filter((d) => d.date.slice(0, 10) < week),
      },
    ].filter((section) => section.data.length)
  }, [docs, kind, week])

  return (
    <DashboardList
      sections={sections}
      itemKey={(d: Doc) => d.key}
      header={
        <>
          <View style={p.between}>
            <Text
              accessibilityRole="button"
              style={p.link}
              onPress={() => router.back()}
            >
              ‹ Back
            </Text>
          </View>
          <Text style={a.title}>Documents</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/documents/report")}
            style={[
              p.between,
              {
                backgroundColor: "white",
                borderRadius: 18,
                padding: 16,
                gap: 12,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={a.label}>Project report</Text>
              <Text style={p.small}>
                Budget, spending and payroll for any period
              </Text>
            </View>
            <View style={[p.pill, { backgroundColor: c.green }]}>
              <Text style={[a.label, { color: "white" }]}>Create</Text>
            </View>
          </Pressable>
          <Pills items={kinds} value={kind} change={setKind} />
        </>
      }
      renderHeading={({ title, data: rows }) => (
        <View style={[p.between, { paddingTop: 6 }]}>
          <Text style={[p.small, { fontFamily: "Geist-SemiBold" }]}>
            {title}
          </Text>
          <Text style={p.small}>{rows.length} files</Text>
        </View>
      )}
      renderItem={(d, last) => (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the PDF to preview or share"
          disabled={busy}
          onPress={() => run(d.share)}
          style={({ pressed }) => [
            p.row,
            {
              gap: 12,
              paddingVertical: 12,
              borderBottomWidth: last ? 0 : 1,
              borderColor: c.line,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
        >
          <View
            style={{
              width: 40,
              height: 46,
              borderRadius: 6,
              backgroundColor: "#fcecea",
              justifyContent: "flex-end",
              alignItems: "center",
              paddingBottom: 6,
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: "700", color: "#ac241c" }}>
              PDF
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[a.label, { fontSize: 15 }]} numberOfLines={1}>
              {d.title}
            </Text>
            <Text style={p.small} numberOfLines={1}>
              {d.detail} · {day(d.date)}
            </Text>
          </View>
          <View style={p.circle}>
            <HugeiconsIcon icon={Download} size={18} color={c.ink} />
          </View>
        </Pressable>
      )}
    >
      {error ? <Text style={a.error}>{error}</Text> : null}
      {!sections.length && (
        <Text style={a.copy}>
          Receipts, payment vouchers and paid pay runs show here as PDFs.
        </Text>
      )}
    </DashboardList>
  )
}
