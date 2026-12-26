import { type MobileItem, mobileItemSchema } from "@workspace/api/schemas"
import { Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { Action, a, Field } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { money } from "@/lib/format"
import { cents } from "@/lib/ledger"

export type ItemDraft = { name: string; qty: string; rate: string }

export function draftOf(item?: MobileItem): ItemDraft {
  return {
    name: item?.itemDescription ?? "",
    qty: String(item?.quantity ?? 1),
    rate: item ? String(item.unitRateCents / 100) : "",
  }
}

/** Adds or edits one receipt item in place. The form holds the draft so it knows about unsaved typing. */
export function ItemEditor({
  draft,
  change,
  currency,
  close,
  save,
  remove,
}: {
  draft: ItemDraft
  change: (draft: ItemDraft) => void
  currency: string
  close: () => void
  save: (item: MobileItem) => void
  /** Given when the item is already on the receipt. */
  remove?: () => void
}) {
  const result = mobileItemSchema.safeParse({
    itemDescription: draft.name,
    quantity: Number(draft.qty),
    unitRateCents: cents(draft.rate),
  })
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: c.line,
        borderRadius: 14,
        padding: 14,
        gap: 14,
      }}
    >
      <View style={p.between}>
        <Text style={[a.label, { fontSize: 16, flex: 1 }]}>
          {remove ? "Edit item" : "Add item"}
        </Text>
        <Text accessibilityRole="button" style={p.link} onPress={close}>
          Cancel
        </Text>
      </View>
      <Field
        label="Description"
        value={draft.name}
        placeholder="Cement, Hima 50kg"
        onChangeText={(name) => change({ ...draft, name })}
      />
      <Field
        label="Quantity"
        keyboardType="number-pad"
        value={draft.qty}
        onChangeText={(qty) => change({ ...draft, qty })}
      />
      <Field
        label={`Unit price · ${currency}`}
        keyboardType="decimal-pad"
        value={draft.rate}
        onChangeText={(v) => change({ ...draft, rate: v.replaceAll(",", "") })}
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
        label={remove ? "Save changes" : "Add item"}
        disabled={!result.success}
        onPress={() => {
          if (result.success) save(result.data)
        }}
      />
      {remove && <Action quiet label="Remove item" onPress={remove} />}
    </View>
  )
}
