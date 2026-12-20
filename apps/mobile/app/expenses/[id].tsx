import { formatReceiptNumber } from "@workspace/api/schemas"
import { File, Paths } from "expo-file-system"
import { router, useLocalSearchParams } from "expo-router"
import * as Sharing from "expo-sharing"
import { useState } from "react"
import { Image, Linking, Pressable, Text, View } from "react-native"
import { Info, useSubmission } from "@/components/expenses/fields"
import { PaymentSheet } from "@/components/expenses/payment-sheet"
import { p, Sheet } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { expenseRequest, saveExpenseChange } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { day, label, money } from "@/lib/format"
import { balance, due } from "@/lib/ledger"

export default function Expense() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, afterSave } = useWorkspace()
  const row = data.expenses.find((e) => e.id === id)
  const [sheet, show] = useState("")
  const [date, change] = useState(row?.date.slice(0, 10) ?? "")
  const [deadline, set] = useState(row?.dueDate?.slice(0, 10) ?? "")
  const { busy, error, run, fail } = useSubmission()
  if (!row) return <Missing />
  const receipt = row.source === "expense"
  const outstanding = balance(row)
  const number = formatReceiptNumber({
    fallbackId: id,
    organizationName: data.name,
  })
    .split("-")
    .pop()
  const share = (pdf: string, voucher = false) =>
    run(async () => {
      if (!(await Sharing.isAvailableAsync()))
        throw new Error("Sharing is unavailable on this device.")
      const response = await expenseRequest(data.slug, { pdf, voucher })
      const file = new File(
        Paths.cache,
        `${(voucher ? "Voucher-" : "Receipt-") + encodeURIComponent(pdf)}.pdf`
      )
      file.create({ overwrite: true })
      try {
        file.write(new Uint8Array(await response.arrayBuffer()))
        await Sharing.shareAsync(file.uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        })
      } finally {
        if (file.exists) file.delete()
      }
    })
  return (
    <Screen
      title={(receipt ? "Receipt #" : "Bill #") + number}
      back={() => router.back()}
    >
      <View style={{ gap: 14 }}>
        {receipt && data.canRecordExpenses && (
          <Text
            style={[p.link, { alignSelf: "flex-end", marginTop: -12 }]}
            onPress={() => {
              fail("")
              change(row.date.slice(0, 10))
              set(row.dueDate?.slice(0, 10) ?? "")
              show("dates")
            }}
          >
            Edit dates
          </Text>
        )}
        <View style={{ alignItems: "center", gap: 6, paddingBottom: 10 }}>
          <Text
            style={[
              a.label,
              {
                fontSize: 12,
                borderRadius: 16,
                paddingHorizontal: 10,
                paddingVertical: 5,
                color: outstanding ? "#a04f09" : c.green,
                backgroundColor: outstanding ? "#fcf3e5" : c.mint,
              },
            ]}
          >
            {outstanding
              ? (row.paid ? "Partial" : "Unpaid") +
                (row.dueDate ? ` · ${due(row)}` : "")
              : "Paid"}
          </Text>
          <Text style={p.num}>{row.amount.toLocaleString("en-US")}</Text>
          <Text
            style={a.copy}
            onPress={() =>
              row.supplierId && router.push(`/suppliers/${row.supplierId}`)
            }
          >
            {row.currency} · {row.supplier}
          </Text>
          {!!row.paid && !!outstanding && (
            <Text style={a.label}>
              {money(outstanding, row.currency)} remaining
            </Text>
          )}
        </View>
        <View>
          <Info name="Project" value={row.projectName} />
          <Info
            name="Budget line"
            value={Array.from(new Set(row.items.map((i) => i.lineName))).join(
              ", "
            )}
          />
          <Info name="Date" value={day(row.date)} />
          {row.enteredBy && <Info name="Entered by" value={row.enteredBy} />}
        </View>
        <View style={p.row}>
          {row.photoUrl && (
            <Pressable
              style={[
                p.row,
                {
                  flex: 1,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: c.line,
                  padding: 10,
                },
              ]}
              onPress={() => row.photoUrl && Linking.openURL(row.photoUrl)}
            >
              <Image
                source={{ uri: row.photoUrl }}
                style={{ width: 38, height: 44, borderRadius: 5 }}
              />
              <Text style={[a.label, { flex: 1 }]}>Supplier receipt</Text>
            </Pressable>
          )}
          {receipt && (
            <Pressable
              style={[
                p.row,
                {
                  flex: 1,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: c.line,
                  padding: 10,
                },
              ]}
              onPress={() => share(id)}
            >
              <Text
                style={[
                  p.small,
                  { color: "#ac241c", backgroundColor: "#fcecea", padding: 8 },
                ]}
              >
                PDF
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={a.label}>Zimba receipt</Text>
                <Text style={p.small}>Share or print</Text>
              </View>
            </Pressable>
          )}
        </View>
        <Text style={[p.title, { fontSize: 18 }]}>Items</Text>
        {row.items.map((item) => (
          <View style={[p.row, p.rule]} key={item.id}>
            <View style={[p.circle, { borderRadius: 12 }]}>
              <Text style={a.label}>{item.quantity}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={a.label}>{item.description}</Text>
              <Text style={p.small}>
                {item.quantity} × {item.unitRate.toLocaleString("en-US")}
              </Text>
            </View>
            <Text style={a.label}>{item.amount.toLocaleString("en-US")}</Text>
          </View>
        ))}
        {!!row.payments.length && <Text style={p.title}>Payments</Text>}
        {row.payments.map((payment) => (
          <View style={p.between} key={payment.id}>
            <View>
              <Text style={a.label}>
                {money(payment.amount, payment.currency)}
              </Text>
              <Text style={p.small}>
                {label(payment.method)} · {day(payment.date)}
              </Text>
            </View>
            <Text style={p.link} onPress={() => share(payment.id, true)}>
              Share voucher
            </Text>
          </View>
        ))}
        {!sheet && error && <Text style={a.error}>{error}</Text>}
      </View>
      <View style={[a.footer, p.row]}>
        {receipt && (
          <View
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 30,
            }}
          >
            <Action
              quiet
              disabled={busy}
              label="Share PDF"
              onPress={() => share(id)}
            />
          </View>
        )}
        {outstanding > 0 && data.canRecordExpenses && row.supplierId && (
          <View style={{ flex: 1.25 }}>
            <Action label="Mark as paid" onPress={() => show("pay")} />
          </View>
        )}
      </View>
      {sheet === "pay" && <PaymentSheet rows={[row]} close={() => show("")} />}
      {sheet === "dates" && (
        <Sheet title="Edit dates" close={() => show("")}>
          <Field label="Expense date" value={date} onChangeText={change} />
          <Field
            label="Due date"
            value={deadline}
            onChangeText={set}
            placeholder="YYYY-MM-DD"
          />
          {error && <Text style={a.error}>{error}</Text>}
          <Action
            disabled={busy}
            label="Save dates"
            onPress={() =>
              run(async () => {
                await saveExpenseChange(data.slug, {
                  action: "dates",
                  id,
                  date,
                  dueDate: deadline || undefined,
                })
                show("")
                await afterSave()
              })
            }
          />
        </Sheet>
      )}
    </Screen>
  )
}
