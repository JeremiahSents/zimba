import { router } from "expo-router"
import { useState } from "react"
import { Text, View } from "react-native"
import { amber, PersonRow, red } from "@/components/payroll/ui"
import { compact, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { day } from "@/lib/format"
import {
  balance,
  due,
  groupRows,
  lateText,
  type Receipt,
  receiptName,
  totals,
} from "@/lib/ledger"
import { initials } from "@/lib/payroll"
import { PaymentSheet } from "./payment-sheet"

const month = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
export const sumText = (rows: Receipt[], value: (row: Receipt) => number) =>
  totals(rows, value)
    .map((t) => `${compact(t.amount)} ${t.currency}`)
    .join(" · ")

/** One expense: what was bought, from whom, and whether it is settled. */
export function ExpenseRow({
  row,
  detail,
  last,
}: {
  row: Receipt
  detail: string
  last: boolean
}) {
  const open = balance(row) > 0
  const late = due(row) === "Overdue"
  return (
    <PersonRow
      name={receiptName(row) || row.supplier}
      avatar={initials(row.supplier)}
      detail={detail}
      amount={row.amount.toLocaleString("en-US")}
      note={!open ? "Paid" : late ? "Overdue" : row.paid ? "Partial" : "Unpaid"}
      noteColor={!open ? c.green : late ? red : amber}
      last={last}
      onPress={() => router.push(`/expenses/${row.id}`)}
    />
  )
}

export function AllExpenses({ rows }: { rows: Receipt[] }) {
  const months = groupRows(
    [...rows].sort((x, y) => y.date.localeCompare(x.date)),
    (e) => e.date.slice(0, 7)
  )
  if (!rows.length) return <Text style={a.copy}>No expenses to show.</Text>
  return Array.from(months, ([key, items]) => (
    <View key={key} style={{ marginBottom: 10 }}>
      <Heading title={month.format(new Date(`${key}-01T00:00:00Z`))}>
        <Text style={[a.label, { color: c.green }]}>
          {sumText(items, (e) => e.amount)}
        </Text>
      </Heading>
      {items.map((e, i) => (
        <ExpenseRow
          key={e.id}
          row={e}
          detail={`${e.supplier} · ${e.projectName} · ${day(e.date)}`}
          last={i === items.length - 1}
        />
      ))}
    </View>
  ))
}

/** Oldest due date first. Tapping a bill records its payment. */
export function UnpaidBills({ rows }: { rows: Receipt[] }) {
  const { data } = useWorkspace()
  const [paying, pay] = useState<Receipt | null>(null)
  const sorted = [...rows].sort((x, y) =>
    (x.dueDate ?? x.date).localeCompare(y.dueDate ?? y.date)
  )
  const groups = [
    ["Overdue", sorted.filter((e) => due(e) === "Overdue")],
    ["Due", sorted.filter((e) => e.dueDate && due(e) !== "Overdue")],
    ["No due date", sorted.filter((e) => !e.dueDate)],
  ] as const
  return (
    <>
      {!rows.length && <Text style={a.copy}>No unpaid bills.</Text>}
      {groups.map(([title, items]) =>
        items.length ? (
          <View key={title} style={{ marginBottom: 10 }}>
            <Heading title={title}>
              <Text style={p.small}>{sumText(items, balance)}</Text>
            </Heading>
            {items.map((e, i) => {
              const payable = data.canRecordExpenses && !!e.supplierId
              return (
                <PersonRow
                  key={e.id}
                  name={receiptName(e) || e.supplier}
                  avatar={initials(e.supplier)}
                  detail={`${e.supplier} · ${e.projectName}`}
                  amount={balance(e).toLocaleString("en-US")}
                  note={lateText(e) ?? due(e)}
                  noteColor={title === "Overdue" ? red : amber}
                  last={i === items.length - 1}
                  onPress={() =>
                    payable ? pay(e) : router.push(`/expenses/${e.id}`)
                  }
                />
              )
            })}
          </View>
        ) : null
      )}
      {paying && <PaymentSheet rows={[paying]} close={() => pay(null)} />}
    </>
  )
}
