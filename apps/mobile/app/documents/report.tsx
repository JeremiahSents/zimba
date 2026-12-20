import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Switch, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Pills, p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { downloadReport } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import { today } from "@/lib/ledger"
import { addDays, weekStartOf } from "@/lib/payroll"
import { sharePdfBytes } from "@/lib/share-pdf"

const periods = ["This week", "This month", "All time", "Custom"]
const sections = [
  ["lines", "Budget vs spent by line"],
  ["expenses", "Every expense, with items"],
  ["payments", "Payments and vouchers"],
  ["payroll", "Payroll summary"],
] as const

function range(period: string, project?: { startDate: string | null }) {
  const now = today()
  if (period === "This week") return [weekStartOf(now), now]
  if (period === "This month") return [`${now.slice(0, 8)}01`, now]
  return [project?.startDate?.slice(0, 10) ?? addDays(now, -365 * 5), now]
}

export default function CreateReport() {
  const { data, lastProject } = useWorkspace()
  const params = useLocalSearchParams<{ project?: string }>()
  const [projectId, setProject] = useState(
    params.project ?? lastProject ?? data.projects[0]?.id ?? ""
  )
  const project = data.projects.find((q) => q.id === projectId)
  const [period, setPeriod] = useState("This month")
  const [custom, setCustom] = useState(() => range("This month"))
  const [include, setInclude] = useState<string[]>(sections.map(([k]) => k))
  const { run, busy, error } = useSubmission()
  const [from, to] = period === "Custom" ? custom : range(period, project)
  const dated = /^\d{4}-\d{2}-\d{2}$/
  const valid =
    project &&
    include.length &&
    dated.test(from ?? "") &&
    dated.test(to ?? "") &&
    (from ?? "") <= (to ?? "")

  return (
    <Screen title="Project report" back={() => !busy && router.back()}>
      <View style={{ gap: 14 }}>
        <Choice
          title="Project"
          items={data.projects}
          value={projectId}
          onChange={setProject}
        />
        <Text style={a.label}>Period</Text>
        <Pills items={periods} value={period} change={setPeriod} />
        {period === "Custom" ? (
          <View style={[p.row, { gap: 10 }]}>
            <View style={{ flex: 1 }}>
              <Field
                label="From"
                value={custom[0]}
                placeholder="YYYY-MM-DD"
                onChangeText={(v) => setCustom([v, custom[1] ?? ""])}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="To"
                value={custom[1]}
                placeholder="YYYY-MM-DD"
                onChangeText={(v) => setCustom([custom[0] ?? "", v])}
              />
            </View>
          </View>
        ) : (
          from &&
          to && (
            <Text style={p.small}>
              {day(from)} – {day(to)}
            </Text>
          )
        )}
        <View style={p.between}>
          <Text style={p.small}>Include in the PDF</Text>
          <Text style={p.small}>
            {include.length} of {sections.length}
          </Text>
        </View>
        {sections.map(([key, name]) => (
          <View key={key} style={[p.between, p.rule, { paddingVertical: 10 }]}>
            <Text style={[a.label, { flex: 1 }]}>{name}</Text>
            <Switch
              accessibilityLabel={name}
              value={include.includes(key)}
              trackColor={{ true: c.green, false: c.line }}
              onValueChange={(on) =>
                setInclude(
                  on ? [...include, key] : include.filter((k) => k !== key)
                )
              }
            />
          </View>
        ))}
        <Text style={p.small}>
          For your client or accountant. Built on the server from the latest
          figures; share it to WhatsApp, email or print.
        </Text>
        {error ? <Text style={a.error}>{error}</Text> : null}
      </View>
      <View style={a.footer}>
        <Action
          label={busy ? "Creating…" : "Create PDF"}
          disabled={busy || !valid}
          onPress={() =>
            run(async () => {
              if (!project || !from || !to) return
              const bytes = await downloadReport(data.slug, {
                projectId: project.id,
                from,
                to,
                sections: include,
              })
              await sharePdfBytes(
                `${project.name} report ${from} to ${to}`,
                bytes
              )
            })
          }
        />
      </View>
    </Screen>
  )
}
