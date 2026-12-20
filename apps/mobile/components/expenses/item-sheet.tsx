import { type MobileItem, mobileItemSchema } from "@workspace/api/schemas"
import { useState } from "react"
import { Text } from "react-native"
import { p, Sheet } from "@/components/projects/project"
import { Action, Field } from "@/components/shared/controls"
import { money } from "@/lib/format"
import { cents } from "@/lib/ledger"

export function ItemSheet({
  initial,
  close,
  save,
  remove,
  currency,
}: {
  initial?: MobileItem
  close: () => void
  save: (item: MobileItem) => void
  remove: () => void
  currency: string
}) {
  const [name, set] = useState(initial?.itemDescription ?? "")
  const [qty, count] = useState(String(initial?.quantity ?? 1))
  const [rate, price] = useState(
    initial ? String(initial.unitRateCents / 100) : ""
  )
  const result = mobileItemSchema.safeParse({
    itemDescription: name,
    quantity: Number(qty),
    unitRateCents: cents(rate),
  })
  return (
    <Sheet title={initial ? "Edit item" : "Add item"} close={close}>
      <Field
        label="Description"
        value={name}
        placeholder="Cement, Hima 50kg"
        onChangeText={set}
      />
      <Field
        label="Quantity"
        keyboardType="number-pad"
        value={qty}
        onChangeText={count}
      />
      <Field
        label={`Unit price · ${currency}`}
        keyboardType="decimal-pad"
        value={rate}
        onChangeText={(v) => price(v.replaceAll(",", ""))}
      />
      <Text style={p.title}>
        {money(
          result.success
            ? (result.data.quantity * result.data.unitRateCents) / 100
            : 0,
          currency
        )}
      </Text>
      <Action
        label={initial ? "Save changes" : "Add item"}
        disabled={!result.success}
        onPress={() => {
          if (result.success) save(result.data)
        }}
      />
      {initial && <Action quiet label="Remove item" onPress={remove} />}
    </Sheet>
  )
}
