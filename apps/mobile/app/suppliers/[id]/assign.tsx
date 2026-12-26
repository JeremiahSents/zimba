import { router, Stack, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { p } from "@/components/projects/project"
import { Action, a, Screen } from "@/components/shared/controls"
import { Missing } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"

export default function AssignSupplier() {
  const params = useLocalSearchParams<{ id: string; project?: string }>()
  const { data, afterSave } = useWorkspace()
  const supplier = data.suppliers.find((s) => s.id === params.id)
  const projects = data.projects.filter((q) => q.status === "active")
  const [project, set] = useState(
    (projects.find((q) => q.id === params.project) ?? projects[0])?.id ?? ""
  )
  const q = projects.find((item) => item.id === project)
  const assigned = (id: string) =>
    supplier?.assignments
      .filter((x) => x.projectId === id)
      .map((x) => x.lineId) ?? []
  const [lines, choose] = useState(() => assigned(project))
  const { run, busy, error } = useSubmission()
  if (!supplier || !data.canRecordExpenses) return <Missing />
  async function save() {
    await saveExpenseChange(data.slug, {
      action: "assign",
      supplierId: params.id,
      projectId: project,
      lineIds: lines,
    })
    await afterSave()
    router.back()
  }
  return (
    <Screen
      title="Assign supplier"
      back={() => {
        if (!busy) router.back()
      }}
    >
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={{ gap: 14 }}>
        <Text style={p.title}>{supplier.name}</Text>
        <Choice
          title="Project"
          items={projects}
          value={project}
          onChange={(v) => {
            set(v)
            choose(assigned(v))
          }}
        />
        <Text style={a.label}>Budget lines</Text>
        {!q?.lines.length && (
          <Text style={a.copy}>Add a project with budget lines first.</Text>
        )}
        {q?.lines.map((l) => (
          <Pressable
            style={[p.between, p.rule]}
            key={l.id}
            onPress={() =>
              choose(
                lines.includes(l.id)
                  ? lines.filter((id) => id !== l.id)
                  : [...lines, l.id]
              )
            }
            accessibilityRole="checkbox"
            accessibilityState={{ checked: lines.includes(l.id) }}
          >
            <Text style={a.label}>{l.name}</Text>
            <Text style={p.link}>{lines.includes(l.id) ? "✓" : "○"}</Text>
          </Pressable>
        ))}
      </View>
      <View style={a.footer}>
        {error && <Text style={a.error}>{error}</Text>}
        <Action
          label={
            busy
              ? "Saving…"
              : lines.length || !assigned(project).length
                ? "Save assignment"
                : "Remove assignment"
          }
          disabled={busy || (!lines.length && !assigned(project).length)}
          onPress={() => run(save)}
        />
      </View>
    </Screen>
  )
}
