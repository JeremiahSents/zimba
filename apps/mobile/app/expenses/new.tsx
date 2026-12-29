import type { MobileItem } from "@workspace/api/schemas"
import { randomUUID } from "expo-crypto"
import { File } from "expo-file-system"
import * as Picker from "expo-image-picker"
import { router, useLocalSearchParams } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Image, Pressable, Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import {
  draftOf,
  type ItemDraft,
  ItemEditor,
} from "@/components/expenses/item-editor"
import { Pills, p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
import { methodKey, methods, today } from "@/lib/ledger"

type Item = MobileItem & { key: string }
/** The item being edited, or none while adding one. */
type Editing = { item?: Item; draft: ItemDraft }

export default function NewExpense() {
  const { data, afterSave, lastProject, selectProject } = useWorkspace()
  const params = useLocalSearchParams<{
    project?: string
    repeat?: string
    camera?: string
    supplier?: string
  }>()
  const source = data.expenses.find((e) => e.id === params.repeat)
  const projects = data.projects.filter((q) => q.status === "active")
  const [project, setProject] = useState(
    source?.projectId || params.project || lastProject
  )
  const q = projects.find((v) => v.id === project) ?? projects[0]
  const [lineId, line] = useState(source?.items[0]?.lineId ?? "")
  const budget =
    q?.lines.find((l) => l.id === lineId) ??
    (q?.lines.length === 1 ? q.lines[0] : undefined)
  const [supplier, choose] = useState(
    source?.supplierId || params.supplier || ""
  )
  const assigned = new Set(
    data.suppliers
      .filter((s) =>
        s.assignments.some(
          (x) => x.projectId === q?.id && (!budget || budget.id === x.lineId)
        )
      )
      .map((s) => s.id)
  )
  const suppliers = data.suppliers
    .filter((s) => s.status === "active")
    .sort((x, y) => Number(assigned.has(y.id)) - Number(assigned.has(x.id)))
  const [date, setDate] = useState(today)
  const [due, setDue] = useState("")
  const [payment, pay] = useState("Pay later")
  const [method, setMethod] = useState("Cash")
  const [items, update] = useState<Item[]>(
    () =>
      source?.items.map((i) => ({
        key: randomUUID(),
        itemDescription: i.description,
        quantity: i.quantity,
        unitRateCents: Math.round(i.unitRate * 100),
      })) ?? []
  )
  const [editing, edit] = useState<Editing | null>(null)
  const [key] = useState(randomUUID)
  const [photo, attach] = useState<Picker.ImagePickerAsset | null>(null)
  const file = useRef<string | undefined>(undefined)
  const { run, busy, error, fail } = useSubmission()
  const total = items.reduce((s, i) => s + i.quantity * i.unitRateCents, 0)
  const currency = q?.currency ?? "UGX"
  const pick = useCallback(
    async (camera: boolean) => {
      try {
        if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
          fail("Allow camera access or choose a photo from your library.")
          return
        }
        const options = { quality: 0.6, allowsEditing: false }
        const result = camera
          ? await Picker.launchCameraAsync(options)
          : await Picker.launchImageLibraryAsync(options)
        if (!result.canceled) {
          file.current = undefined
          attach(result.assets[0])
          fail("")
        }
      } catch {
        fail("Couldn’t open the camera or library. Try again.")
      }
    },
    [fail]
  )
  const opened = useRef(false)
  useEffect(() => {
    if (params.camera && !opened.current && data.canRecordExpenses) {
      opened.current = true
      void pick(true)
    }
  }, [params.camera, data.canRecordExpenses, pick])
  if (!data.canRecordExpenses) return <Missing />
  const original = draftOf(editing?.item)
  const unsaved =
    !!editing &&
    (editing.draft.name !== original.name ||
      editing.draft.qty !== original.qty ||
      editing.draft.rate !== original.rate)
  const locked = busy || unsaved
  const editor = ({ item, draft }: Editing) => (
    <ItemEditor
      draft={draft}
      change={(next) => edit({ item, draft: next })}
      currency={currency}
      close={() => edit(null)}
      save={(saved) => {
        update(
          item
            ? items.map((i) =>
                i.key === item.key ? { ...saved, key: item.key } : i
              )
            : [...items, { ...saved, key: randomUUID() }]
        )
        edit(null)
      }}
      remove={
        item &&
        (() => {
          update(items.filter((i) => i.key !== item.key))
          edit(null)
        })
      }
    />
  )
  async function save() {
    if (!q || !budget) return
    if (photo && !file.current) {
      const form = new FormData()
      form.append("photo", new File(photo.uri))
      file.current = await saveExpenseChange(data.slug, form)
    }
    const id = await saveExpenseChange(data.slug, {
      action: "expense",
      projectId: q.id,
      lineId: budget.id,
      supplierId: supplier,
      items,
      date,
      dueDate: payment === "Pay later" ? due || undefined : undefined,
      receiptFileId: file.current,
      method: payment === "Paid now" ? methodKey(method) : undefined,
      idempotencyKey: key,
    })
    selectProject(q.id)
    await afterSave()
    router.replace(`/expenses/${id}`)
  }
  return (
    <Screen
      title="New expense"
      back={() => {
        if (!busy) router.back()
      }}
    >
      <View style={{ gap: 14 }}>
        <Pressable
          disabled={busy}
          onPress={() =>
            Alert.alert("Receipt photo", "", [
              { text: "Camera", onPress: () => pick(true) },
              { text: "Photo library", onPress: () => pick(false) },
              { text: "Cancel", style: "cancel" },
            ])
          }
          style={[
            a.row,
            {
              backgroundColor: c.canvas,
              padding: 14,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: c.line,
              borderRadius: 16,
            },
          ]}
        >
          {photo ? (
            <Image
              source={{ uri: photo.uri }}
              style={{ width: 50, height: 62, borderRadius: 6 }}
            />
          ) : (
            <Text style={p.title}>＋</Text>
          )}
          <View style={{ flex: 1 }}>
            <Text style={a.label}>
              {photo ? "Receipt photo attached" : "Attach receipt photo"}
            </Text>
            <Text numberOfLines={1} style={p.small}>
              {photo
                ? "Retake or remove"
                : "Camera or photo library · up to 4 MB"}
            </Text>
          </View>
        </Pressable>
        {photo && (
          <Text
            style={p.link}
            onPress={() => {
              if (!busy) {
                attach(null)
                file.current = undefined
              }
            }}
          >
            Remove photo
          </Text>
        )}
        {q ? (
          <Choice
            title="Project"
            value={q.id}
            items={projects}
            onChange={(v) => {
              setProject(v)
              line("")
            }}
          />
        ) : (
          <Text style={a.copy}>Create an active project first.</Text>
        )}
        {q && !q.lines.length ? (
          <Text style={p.link} onPress={() => router.push(`/projects/${q.id}`)}>
            Open project to add a budget line
          </Text>
        ) : (
          <Choice
            title="Budget line"
            value={budget?.id ?? ""}
            items={q?.lines ?? []}
            onChange={line}
          />
        )}
        <Choice
          title="Supplier"
          items={suppliers}
          value={supplier}
          onChange={choose}
        />
        <Text
          style={p.link}
          onPress={() => router.push("/suppliers/new?returnToExpense=1")}
        >
          ＋ New supplier
        </Text>
        <Field
          label="Date"
          placeholder="YYYY-MM-DD"
          value={date}
          onChangeText={setDate}
        />
        <View style={p.between}>
          <Text style={[p.title, { fontSize: 18 }]}>Items</Text>
          {(!editing || editing.item) && (
            <Text
              accessibilityRole="button"
              accessibilityState={{ disabled: locked }}
              disabled={locked}
              style={[p.link, { opacity: locked ? 0.5 : 1 }]}
              onPress={() => edit({ draft: draftOf() })}
            >
              ＋ Add item
            </Text>
          )}
        </View>
        {editing && !editing.item && editor(editing)}
        {items.map((item) =>
          editing?.item?.key === item.key ? (
            <View key={item.key}>{editor(editing)}</View>
          ) : (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ disabled: locked }}
              disabled={locked}
              style={[
                p.between,
                p.rule,
                { paddingVertical: 9, opacity: locked ? 0.5 : 1 },
              ]}
              onPress={() => edit({ item, draft: draftOf(item) })}
            >
              <View style={{ flex: 1 }}>
                <Text style={a.label}>{item.itemDescription}</Text>
                <Text style={p.small}>
                  {item.quantity} ×{" "}
                  {(item.unitRateCents / 100).toLocaleString("en-US")}
                </Text>
              </View>
              <Text style={a.label}>
                {((item.quantity * item.unitRateCents) / 100).toLocaleString(
                  "en-US"
                )}
              </Text>
            </Pressable>
          )
        )}
        <Pills items={["Pay later", "Paid now"]} value={payment} change={pay} />
        {payment === "Paid now" ? (
          <Pills items={methods} value={method} change={setMethod} />
        ) : (
          <Field
            label="Due date (optional)"
            value={due}
            placeholder="YYYY-MM-DD"
            onChangeText={setDue}
          />
        )}
        {error && (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        )}
      </View>
      <View style={a.footer}>
        <View style={[p.between, { flexWrap: "wrap" }]}>
          <Text style={a.copy}>Total · {items.length} items</Text>
          <Text style={p.title}>{money(total / 100, currency)}</Text>
        </View>
        {unsaved && (
          <Text style={p.small}>
            Save or cancel the open item before saving the expense.
          </Text>
        )}
        <Action
          disabled={
            locked ||
            !total ||
            !budget ||
            !suppliers.some((s) => s.id === supplier)
          }
          label={busy ? "Saving…" : "Save expense"}
          onPress={() => {
            edit(null)
            run(save)
          }}
        />
      </View>
    </Screen>
  )
}
