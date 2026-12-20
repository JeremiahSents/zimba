import { projectDetailsSchema } from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useRef, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { type Line, LineSheet } from "@/components/projects/line-sheet"
import { p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { saveProject } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"

export default function NewProject() {
  const { data, afterSave } = useWorkspace()
  const { edit } = useLocalSearchParams<{ edit?: string }>()
  const project = data.projects.find((q) => q.id === edit)
  const [step, setStep] = useState(1)
  const [form, set] = useState({
    name: project?.name ?? "",
    location: project?.location ?? "",
    landSize: project?.landSize ?? "",
    buildingType: project?.buildingType ?? "",
    clientName: project?.clientName ?? "",
    startDate: project?.startDate?.slice(0, 10) ?? "",
    targetEndDate: project?.endDate?.slice(0, 10) ?? "",
  })
  const nextKey = useRef(0)
  const [lines, update] = useState<(Line & { key: number })[]>([])
  const [index, open] = useState<number | null>(null)
  const [error, fail] = useState("")
  const [busy, sending] = useState(false)
  if (!data.canManageProjects || (edit && !project)) return <Missing />
  const total = lines.reduce((s, l) => s + l.budget, 0)
  function field(key: keyof typeof form, label: string, date = false) {
    return (
      <View style={{ flex: 1 }}>
        <Field
          label={label}
          placeholder={date ? "YYYY-MM-DD" : undefined}
          maxLength={date ? 10 : 240}
          value={form[key]}
          onChangeText={(v) => {
            set({ ...form, [key]: v })
            fail("")
          }}
        />
      </View>
    )
  }
  async function next() {
    if (busy) return
    const details = projectDetailsSchema.safeParse({
      ...form,
      clientName: form.clientName.trim() || null,
      startDate: form.startDate || null,
      targetEndDate: form.targetEndDate || null,
    })
    if (!details.success) {
      fail(
        "Enter a project name, location, building type and land size. Use YYYY-MM-DD for dates and check their order."
      )
      return
    }
    if (step === 1 && !edit) {
      setStep(2)
      return
    }
    sending(true)
    try {
      const id = await saveProject(
        data.slug,
        edit
          ? { action: "edit", projectId: edit, details: details.data }
          : {
              action: "create",
              allocations: lines.map(({ name, budget }) => ({ name, budget })),
              details: details.data,
            }
      )
      await afterSave()
      if (edit) router.back()
      else router.replace(`/projects/${id}`)
    } catch (e) {
      fail(e instanceof Error ? e.message : "Couldn’t save project.")
      sending(false)
    }
  }
  return (
    <Screen
      title={edit ? "Edit project" : "New project"}
      back={() => {
        if (!busy) {
          fail("")
          if (step === 2) setStep(1)
          else router.back()
        }
      }}
    >
      <View style={{ gap: 14 }}>
        {!edit && (
          <>
            <View style={p.row}>
              {[1, 2].map((n) => (
                <View
                  key={n}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: step >= n ? c.green : c.line,
                  }}
                />
              ))}
            </View>
            <Text
              style={[
                p.small,
                { color: c.green, fontFamily: "Geist_600SemiBold" },
              ]}
            >
              STEP {step} OF 2 · {step === 1 ? "DETAILS" : "BUDGET"}
            </Text>
          </>
        )}
        {step === 1 ? (
          <>
            {field("name", "Project name")}
            {field("location", "Location")}
            <View style={a.row}>
              {field("buildingType", "Building type")}
              {field("landSize", "Land size")}
            </View>
            {field("clientName", "Client")}
            <View style={a.row}>
              {field("startDate", "Start", true)}
              {field("targetEndDate", "Target end", true)}
            </View>
          </>
        ) : (
          <>
            <Text style={p.title}>Split the budget into lines</Text>
            <Text style={a.copy}>
              Every expense and wage is charged to one line, so you see what's
              running over.
            </Text>
            <View>
              {lines.map((line, i) => (
                <Pressable
                  key={line.key}
                  onPress={() => open(i)}
                  style={[p.rule, p.between]}
                >
                  <Text style={[a.label, { flex: 1 }]}>{line.name}</Text>
                  <Text style={a.label}>
                    {line.budget.toLocaleString("en-US")}
                  </Text>
                </Pressable>
              ))}
            </View>
            {lines.length < 200 && (
              <Pressable
                onPress={() => open(lines.length)}
                style={[
                  a.row,
                  {
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderRadius: 12,
                    borderColor: c.line,
                    padding: 14,
                  },
                ]}
              >
                <View style={[p.circle, { backgroundColor: c.mint }]}>
                  <Text style={p.link}>＋</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[a.label, { color: c.green }]}>
                    Add budget line
                  </Text>
                  <Text style={p.small}>
                    Plumbing, electrical, permits or your own
                  </Text>
                </View>
              </Pressable>
            )}
          </>
        )}
        {error && <Text style={a.error}>{error}</Text>}
      </View>
      <View style={a.footer}>
        {step === 2 && (
          <View style={[p.between, { flexWrap: "wrap", paddingVertical: 8 }]}>
            <Text style={a.copy}>Total budget · {lines.length} lines</Text>
            <Text style={p.title}>{money(total, "UGX")}</Text>
          </View>
        )}
        <Action
          label={
            busy
              ? "Saving…"
              : edit
                ? "Save changes"
                : step === 1
                  ? "Next: set the budget"
                  : "Create project"
          }
          disabled={busy || (step === 2 && !lines.length)}
          onPress={next}
        />
      </View>
      {index !== null && (
        <LineSheet
          currency="UGX"
          total={total}
          initial={lines[index]}
          close={() => open(null)}
          remove={
            lines[index]
              ? () => {
                  update(lines.filter((_, i) => i !== index))
                  open(null)
                }
              : undefined
          }
          save={async (line) => {
            if (lines[index])
              update(
                lines.map((l, i) => (i === index ? { ...line, key: l.key } : l))
              )
            else {
              update([...lines, { ...line, key: nextKey.current++ }])
              open(lines.length + 1)
            }
          }}
        />
      )}
    </Screen>
  )
}
