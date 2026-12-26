import {
  defaultReportSections,
  monthStartOf,
  type ReportSection,
  reportPeriods,
  reportRange,
  reportRangeLabel,
  reportSections,
} from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Switch, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Pills, p } from "@/components/projects/project"
import { Action, a, Screen } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { colors as c } from "@/components/shared/ui"
import { downloadReport } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"
import { sharePdfBytes } from "@/lib/share-pdf"

const labels = reportPeriods.map((item) => item.label)

export default function CreateReport() {
  const { data, lastProject } = useWorkspace()
  const params = useLocalSearchParams<{ project?: string }>()
  const [projectId, setProject] = useState(
    params.project ?? lastProject ?? data.projects[0]?.id ?? ""
  )
  const project = data.projects.find((q) => q.id === projectId)
  const [chosen, choose] = useState<string>("This month")
  const period = reportPeriods.find((item) => item.label === chosen)?.key
  const [custom, setCustom] = useState(() => ({
    from: monthStartOf(today()),
    to: today(),
  }))
  const [include, setInclude] = useState<ReportSection[]>(defaultReportSections)
  const { run, busy, error } = useSubmission()
  const range =
    !period || period === "custom" ? custom : reportRange(period, today())
  const valid = project && include.length > 0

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
        <Pills items={labels} value={chosen} change={choose} />
        {period === "custom" ? (
          <View style={[p.row, { gap: 10 }]}>
            <View style={{ flex: 1 }}>
              <DateField
                label="From"
                value={custom.from}
                max={custom.to}
                onChange={(from) => setCustom({ ...custom, from })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <DateField
                label="To"
                value={custom.to}
                min={custom.from}
                onChange={(to) => setCustom({ ...custom, to })}
              />
            </View>
          </View>
        ) : (
          <Text style={p.small}>{reportRangeLabel(range)}</Text>
        )}
        <View style={p.between}>
          <Text style={p.small}>Include in the PDF</Text>
          <Text style={p.small}>
            {include.length} of {reportSections.length}
          </Text>
        </View>
        {reportSections.map(({ key, label: name }) => (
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
              if (!project) return
              const bytes = await downloadReport(data.slug, {
                projectId: project.id,
                ...range,
                sections: include,
              })
              await sharePdfBytes(
                `${project.name} report ${reportRangeLabel(range)}`,
                bytes
              )
            })
          }
        />
      </View>
    </Screen>
  )
}
