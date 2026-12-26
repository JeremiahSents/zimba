import { useState } from "react"
import { Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { DateField } from "@/components/shared/date-picker"
import { colors as c } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import type { Receipt } from "@/lib/ledger"
import { useSubmission } from "./fields"

/** Changes a receipt's expense date and optional due date in place. */
export function DatesEditor({
  row,
  close,
}: {
  row: Receipt
  close: () => void
}) {
  const { data, afterSave } = useWorkspace()
  const [date, setDate] = useState(row.date.slice(0, 10))
  const [deadline, setDeadline] = useState(row.dueDate?.slice(0, 10) ?? "")
  const { busy, error, run } = useSubmission()
  const early = !!deadline && deadline < date
  async function save() {
    await saveExpenseChange(data.slug, {
      action: "dates",
      id: row.id,
      date,
      dueDate: deadline || undefined,
    })
    close()
    await afterSave()
  }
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
        <Text style={[a.label, { fontSize: 16, flex: 1 }]}>Edit dates</Text>
        <Text
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          style={p.link}
          onPress={close}
        >
          Cancel
        </Text>
      </View>
      <DateField label="Expense date" value={date} onChange={setDate} />
      {deadline ? (
        <View>
          <DateField
            label="Due date"
            value={deadline}
            min={date}
            onChange={setDeadline}
          />
          <Text
            accessibilityRole="button"
            style={[p.link, { alignSelf: "flex-start" }]}
            onPress={() => setDeadline("")}
          >
            Remove due date
          </Text>
        </View>
      ) : (
        <Text
          accessibilityRole="button"
          style={[p.link, { alignSelf: "flex-start" }]}
          onPress={() => setDeadline(date)}
        >
          ＋ Add due date
        </Text>
      )}
      {early && (
        <Text style={a.error}>
          The due date can't be before the expense date.
        </Text>
      )}
      {error && (
        <Text accessibilityRole="alert" style={a.error}>
          {error}
        </Text>
      )}
      <Action
        disabled={busy || early}
        label={busy ? "Saving…" : "Save dates"}
        onPress={() => run(save)}
      />
    </View>
  )
}
