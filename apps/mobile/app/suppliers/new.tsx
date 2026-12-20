import { supplierFormSchema } from "@workspace/api/schemas"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Text, View } from "react-native"
import { Choice, useSubmission } from "@/components/expenses/fields"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { Missing } from "@/components/shared/ui"
import { saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

export default function SupplierForm() {
  const { edit, returnToExpense } = useLocalSearchParams<{
    edit?: string
    returnToExpense?: string
  }>()
  const { data, afterSave } = useWorkspace()
  const supplier = data.suppliers.find((s) => s.id === edit)
  const [name, set] = useState(supplier?.name ?? "")
  const [category, choose] = useState(supplier?.category ?? "materials")
  const [contactName, contact] = useState(supplier?.contactName ?? "")
  const [phone, call] = useState(supplier?.phone ?? "")
  const [email, mail] = useState(supplier?.email ?? "")
  const { busy, run, error } = useSubmission()
  if (!data.canRecordExpenses || (edit && !supplier)) return <Missing />
  const categories = Array.from(
    new Set([
      "materials",
      "equipment",
      "labour",
      "services",
      ...data.suppliers.map((s) => s.category),
    ])
  )
  async function save() {
    const result = supplierFormSchema.safeParse({
      name,
      category,
      contactName: contactName.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
    })
    if (!result.success)
      throw new Error("Check the supplier name and contact details.")
    const id = await saveExpenseChange(data.slug, {
      action: "supplier",
      id: edit,
      details: result.data,
    })
    await afterSave()
    if (edit || returnToExpense) router.back()
    else router.replace(`/suppliers/${id}`)
  }
  return (
    <Screen
      title={edit ? "Edit supplier" : "New supplier"}
      back={() => {
        if (!busy) router.back()
      }}
    >
      <View style={{ gap: 16 }}>
        <Field
          label="Supplier name"
          value={name}
          onChangeText={set}
          maxLength={160}
        />
        <Choice
          title="Category"
          items={categories.map((id) => ({ id, name: label(id) }))}
          value={category}
          onChange={choose}
        />
        <Field
          label="Contact person"
          value={contactName}
          onChangeText={contact}
        />
        <Field
          label="Phone"
          value={phone}
          onChangeText={call}
          keyboardType="phone-pad"
          placeholder="+256"
        />
        <Field
          label="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={mail}
        />
        {error && <Text style={a.error}>{error}</Text>}
      </View>
      <View style={a.footer}>
        <Action
          disabled={busy || !name.trim()}
          onPress={() => run(save)}
          label={busy ? "Saving…" : edit ? "Save changes" : "Create supplier"}
        />
      </View>
    </Screen>
  )
}
