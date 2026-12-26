import Arrow from "@hugeicons/core-free-icons/ArrowLeft01Icon"
import Report from "@hugeicons/core-free-icons/ChartHistogramIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, useLocalSearchParams } from "expo-router"
import { useMemo, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { ExpenseList } from "@/components/expenses/expense-list"
import { LineEditor } from "@/components/projects/line-editor"
import { compact, health, Meter, Pills, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { saveProject } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, afterSave } = useWorkspace()
  const q = data.projects.find((item) => item.id === id)
  const [tab, set] = useState("Budget")
  const [adding, show] = useState(false)
  const lines = useMemo(
    () => [...(q?.lines ?? [])].sort((x, y) => health(y).pct - health(x).pct),
    [q?.lines]
  )
  const assigned = useMemo(
    () => lines.reduce((s, l) => s + l.spent, 0),
    [lines]
  )
  const records = useMemo(
    () => data.expenses.filter((e) => e.projectId === id),
    [data.expenses, id]
  )
  const outstanding = useMemo(
    () => records.filter((e) => e.paid < e.amount).length,
    [records]
  )
  if (!q) return <Missing />
  const canEdit = q.status === "active" && data.canManageProjects
  const left = q.budget - q.spent
  const unassigned = q.spent - assigned
  return (
    <ExpenseList
      items={tab === "Expenses" ? records : []}
      header={
        <>
          <View style={p.between}>
            <Pressable
              style={p.circle}
              accessibilityLabel="Back"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/projects")
              }
            >
              <HugeiconsIcon icon={Arrow} size={22} color={c.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Creates a PDF report for this project"
              style={[p.pill, { marginLeft: "auto", minHeight: 40 }]}
              onPress={() =>
                router.push({
                  pathname: "/documents/report",
                  params: { project: id },
                })
              }
            >
              <HugeiconsIcon icon={Report} size={18} color={c.ink} />
              <Text style={a.label}>Report</Text>
            </Pressable>
            {canEdit && (
              <Text
                style={p.link}
                onPress={() =>
                  router.push({
                    pathname: "/projects/new",
                    params: { edit: id },
                  })
                }
              >
                Edit
              </Text>
            )}
          </View>
          <View style={{ gap: 5 }}>
            <View style={p.row}>
              <Text style={[a.title, { flexShrink: 1 }]}>{q.name}</Text>
              <Text
                style={[
                  p.small,
                  {
                    color: c.green,
                    backgroundColor: c.mint,
                    borderRadius: 14,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                  },
                ]}
              >
                {label(q.status)}
              </Text>
            </View>
            <Text style={p.small}>
              {[
                q.location,
                q.buildingType,
                q.landSize,
                q.clientName && `Client: ${q.clientName}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            {(q.startDate || q.endDate) && (
              <Text style={p.small}>
                {q.startDate ? day(q.startDate) : "Start not set"} –{" "}
                {q.endDate ? day(q.endDate) : "End not set"}
              </Text>
            )}
          </View>
          <View style={{ gap: 5 }}>
            <Text style={p.small}>Spent on this project</Text>
            <Text style={p.num}>
              {compact(q.spent)}{" "}
              <Text style={p.unitCopy}>
                of {compact(q.budget)} {q.currency}
              </Text>
            </Text>
            <View style={[p.row, { flexWrap: "wrap" }]}>
              <Text
                style={[p.small, { color: left < 0 ? "#ac241c" : c.green }]}
              >
                {money(Math.abs(left), q.currency)} {left < 0 ? "over" : "left"}
              </Text>
              {outstanding > 0 && (
                <Text style={[p.small, { color: "#a04f09" }]}>
                  {outstanding} unpaid receipts
                </Text>
              )}
            </View>
          </View>
        </>
      }
    >
      <Pills items={["Budget", "Expenses"]} value={tab} change={set} />
      {tab === "Expenses" && !records.length && (
        <Text style={a.copy}>No receipts to show.</Text>
      )}
      {/* Hidden rather than unmounted, so a half-typed line survives a look at the receipts. */}
      <View style={{ gap: 10, display: tab === "Budget" ? "flex" : "none" }}>
        <View style={p.between}>
          <Text style={[a.label, { fontSize: 16 }]}>
            Budget lines · {q.lines.length}
          </Text>
          {canEdit && !adding && (
            <Text role="button" style={p.link} onPress={() => show(true)}>
              Add line
            </Text>
          )}
        </View>
        {adding && (
          <LineEditor
            currency={q.currency}
            total={q.budget}
            close={() => show(false)}
            save={async (line) => {
              await saveProject(data.slug, {
                action: "addLine",
                projectId: id,
                line,
              })
              await afterSave()
            }}
          />
        )}
        {lines.map((l) => (
          <View style={{ gap: 9, paddingVertical: 7 }} key={l.id}>
            <View style={p.between}>
              <Text style={[a.label, { flex: 1 }]}>{l.name}</Text>
              <Text
                style={p.small}
                accessibilityLabel={`${money(l.spent, q.currency)} of ${money(l.budget, q.currency)}`}
              >
                {compact(l.spent)} / {compact(l.budget)}
              </Text>
            </View>
            <Meter item={l} />
          </View>
        ))}
        {Math.abs(unassigned) >= 0.01 && (
          <Text style={a.copy}>
            Outside budget lines · {money(unassigned, q.currency)}
          </Text>
        )}
      </View>
    </ExpenseList>
  )
}
