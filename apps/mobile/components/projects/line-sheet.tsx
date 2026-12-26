import { budgetLineSchema } from "@workspace/api/schemas"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Action, a, Field } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { money } from "@/lib/format"
import { p, Sheet } from "./project"
export type Line = { name: string; budget: number }
export function LineSheet({
  close,
  total,
  currency,
  save,
  initial,
  suggested,
  remove,
}: {
  close: () => void
  total: number
  currency: string
  save: (line: Line) => Promise<void>
  initial?: Line
  /** Fills in the name when only this one line is wanted. */
  suggested?: string
  remove?: () => void
}) {
  const [name, setName] = useState(initial?.name ?? suggested ?? "")
  const [amount, setAmount] = useState(initial ? String(initial.budget) : "")
  const [error, fail] = useState("")
  const [busy, setBusy] = useState(false)
  const budget = Number(amount)
  const sum = total + budget - (initial?.budget ?? 0)
  const result = budgetLineSchema.safeParse({ name, budget })
  async function submit(another = false) {
    if (!result.success || busy) return
    setBusy(true)
    try {
      await save(result.data)
      if (another) {
        setName("")
        setAmount("")
        fail("")
      } else close()
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save this line.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      title={initial ? "Edit budget line" : "Add budget line"}
      close={() => {
        if (!busy) close()
      }}
    >
      <Text style={a.copy}>Expenses and wages get charged to this line.</Text>
      <Field
        label="Line name"
        maxLength={160}
        value={name}
        onChangeText={setName}
      />
      <Field
        label={`Budgeted amount · ${currency}`}
        keyboardType="decimal-pad"
        placeholder="0"
        value={amount}
        onChangeText={(v) => {
          const clean = v.replaceAll(",", "")
          if (/^\d*\.?\d{0,2}$/.test(clean)) setAmount(clean)
        }}
      />
      {budget > 0 && (
        <Text style={p.small}>
          {Math.round((budget / sum) * 100)}% of the project budget · new total{" "}
          {money(sum, currency)}
        </Text>
      )}
      {!suggested && (
        <>
          <Text style={[p.small, { letterSpacing: 0.5 }]}>
            OR PICK A COMMON LINE
          </Text>
          <View style={[p.row, { flexWrap: "wrap" }]}>
            {[
              "Site preparation",
              "Foundation",
              "Walling & frame",
              "Roofing",
              "Labour",
              "Plumbing",
              "Electrical",
              "Permits & fees",
              "Contingency",
            ].map((n) => (
              <Pressable
                key={n}
                onPress={() => setName(n)}
                style={[p.pill, { borderWidth: 1, borderColor: c.line }]}
              >
                <Text style={a.label}>
                  <Text style={{ color: c.green }}>＋ </Text>
                  {n}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {error && <Text style={a.error}>{error}</Text>}
      <Action
        label={busy ? "Saving…" : initial ? "Save changes" : "Add line"}
        disabled={busy || !result.success}
        onPress={() => submit()}
      />
      {remove ? (
        <Action label="Remove line" quiet onPress={remove} />
      ) : (
        !initial &&
        !suggested && (
          <Action
            quiet
            label="Add and start another"
            disabled={busy || !result.success}
            onPress={() => submit(true)}
          />
        )
      )}
    </Sheet>
  )
}
