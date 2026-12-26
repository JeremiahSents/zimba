import { randomUUID } from "expo-crypto"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Pressable, ScrollView, Text, TextInput, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { Pills, p } from "@/components/projects/project"
import { Action, a, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "⌫"]

/** One-line expense in a few taps: amount, line, supplier, optional note. */
export default function QuickExpense() {
  const { data, lastProject, selectProject, afterSave } = useWorkspace()
  const params = useLocalSearchParams<{ project?: string }>()
  const projects = data.projects.filter((q) => q.status === "active")
  const [projectId, setProject] = useState(
    params.project ||
      (projects.some((q) => q.id === lastProject)
        ? lastProject
        : projects[0]?.id) ||
      ""
  )
  const project = projects.find((q) => q.id === projectId)
  const [lineId, setLine] = useState(project?.lines[0]?.id ?? "")
  const line = project?.lines.find((l) => l.id === lineId)
  const recent = data.expenses
    .filter((e) => e.projectId === projectId && e.supplierId)
    .map((e) => e.supplierId as string)
  const suppliers = data.suppliers
    .filter((s) => s.status === "active")
    .sort(
      (x, y) =>
        (recent.indexOf(x.id) + 1 || 1e6) - (recent.indexOf(y.id) + 1 || 1e6)
    )
  const [supplierId, setSupplier] = useState(suppliers[0]?.id ?? "")
  const supplier = suppliers.find((s) => s.id === supplierId)
  const [digits, setDigits] = useState("")
  const [note, setNote] = useState("")
  const [key] = useState(randomUUID)
  const { run, busy, error } = useSubmission()
  if (!data.canRecordExpenses) return <Missing />
  const amount = Number(digits || 0)
  const projectParam = encodeURIComponent(projectId)
  const forms = [
    ["Full receipt", `/expenses/new?project=${projectParam}`],
    ["Snap photo", `/expenses/new?camera=1&project=${projectParam}`],
    ["Log crew days", `/payroll/days?project=${projectParam}`],
  ] as const
  const valid = project && line && supplier && amount > 0

  function press(k: string) {
    if (k === "⌫") setDigits(digits.slice(0, -1))
    else if ((digits + k).length <= 12)
      setDigits((digits + k).replace(/^0+/, ""))
  }
  function save(paid: boolean) {
    run(async () => {
      if (!project || !line || !supplier) return
      const id = await saveExpenseChange(data.slug, {
        action: "expense",
        projectId: project.id,
        lineId: line.id,
        supplierId: supplier.id,
        items: [
          {
            itemDescription: note.trim() || line.name,
            quantity: 1,
            unitRateCents: amount * 100,
          },
        ],
        date: today(),
        method: paid ? "cash" : undefined,
        idempotencyKey: key,
      })
      selectProject(project.id)
      await afterSave()
      router.replace(`/expenses/${id}`)
    })
  }

  return (
    <Screen title="Quick expense" back={() => !busy && router.back()}>
      <View style={{ gap: 10 }}>
        <View style={p.row}>
          {forms.map(([title, url]) => (
            <Pressable
              key={title}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => router.replace(url)}
              style={[
                p.pill,
                {
                  flex: 1,
                  minHeight: 40,
                  paddingHorizontal: 6,
                  backgroundColor: c.soft,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[a.label, { fontSize: 13 }]}
              >
                {title}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={p.small}>Project</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, alignItems: "center" }}
        >
          {projects.map((q) => {
            const on = q.id === projectId
            return (
              <Pressable
                key={q.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setProject(q.id)
                  setLine(q.lines[0]?.id ?? "")
                }}
                style={[
                  p.pill,
                  {
                    maxWidth: 220,
                    backgroundColor: on ? c.ink : "transparent",
                    borderColor: on ? c.ink : c.line,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    a.label,
                    { fontSize: 13, color: on ? "white" : c.ink },
                  ]}
                >
                  {q.name}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
        <Text
          accessibilityLabel={`${amount.toLocaleString("en-US")} ${project?.currency ?? "UGX"}`}
          style={[
            p.num,
            { textAlign: "center", fontSize: 40, marginVertical: 2 },
          ]}
        >
          {amount.toLocaleString("en-US")}
          <Text style={[p.small, { fontSize: 14, letterSpacing: 0 }]}>
            {" "}
            {project?.currency ?? "UGX"}
          </Text>
        </Text>
        <Text style={p.small}>Budget line</Text>
        <Pills
          items={project?.lines.map((l) => l.name) ?? []}
          value={line?.name ?? ""}
          change={(name) =>
            setLine(project?.lines.find((l) => l.name === name)?.id ?? "")
          }
        />
        <Text style={p.small}>Supplier · recent</Text>
        <Pills
          items={[...suppliers.slice(0, 8).map((s) => s.name), "+ New"]}
          value={supplier?.name ?? ""}
          change={(name) =>
            name === "+ New"
              ? router.push("/suppliers/new?returnToExpense=1")
              : setSupplier(suppliers.find((s) => s.name === name)?.id ?? "")
          }
        />
        <TextInput
          accessibilityLabel="Note"
          placeholder="What was it for? (optional)"
          placeholderTextColor={c.muted}
          value={note}
          onChangeText={setNote}
          style={[
            a.field,
            a.copy,
            { color: c.ink, backgroundColor: c.soft, borderWidth: 0 },
          ]}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {keys.map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={k === "⌫" ? "Delete" : k}
              onPress={() => press(k)}
              style={({ pressed }) => ({
                width: "33.33%",
                height: 46,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor: pressed ? c.soft : "transparent",
              })}
            >
              <Text
                style={[a.label, { fontSize: 22, fontFamily: "Geist-Regular" }]}
              >
                {k}
              </Text>
            </Pressable>
          ))}
        </View>
        {error ? <Text style={a.error}>{error}</Text> : null}
      </View>
      <View
        style={[a.footer, { flexDirection: "row", gap: 10, paddingTop: 12 }]}
      >
        <View
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 40,
          }}
        >
          <Action
            quiet
            label="Save, unpaid"
            disabled={busy || !valid}
            onPress={() => save(false)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Action
            label={busy ? "Saving…" : "Save, paid cash"}
            disabled={busy || !valid}
            onPress={() => save(true)}
          />
        </View>
      </View>
    </Screen>
  )
}
