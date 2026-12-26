import { router } from "expo-router"
import { memo, type ReactNode, useMemo } from "react"
import { Text } from "react-native"
import { amber, PersonRow, red } from "@/components/payroll/ui"
import { compact, DashboardList, p } from "@/components/projects/project"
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

type ListProps = {
  rows: Receipt[]
  header: ReactNode
  /** The view tabs, above the list. */
  children: ReactNode
}

const month = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const rowKey = (row: Receipt) => row.id
export const sumText = (rows: Receipt[], value: (row: Receipt) => number) =>
  totals(rows, value)
    .map((t) => `${compact(t.amount)} ${t.currency}`)
    .join(" · ")

/** One expense: what was bought, from whom, and whether it is settled. */
export const ExpenseRow = memo(function ExpenseRow({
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
})

export function AllExpenses({ rows, header, children }: ListProps) {
  const sections = useMemo(() => {
    const months = groupRows(
      [...rows].sort((x, y) => y.date.localeCompare(x.date)),
      (e) => e.date.slice(0, 7)
    )
    return Array.from(months, ([key, data]) => ({
      key,
      title: month.format(new Date(`${key}-01T00:00:00Z`)),
      total: sumText(data, (e) => e.amount),
      data,
    }))
  }, [rows])
  return (
    <DashboardList
      header={header}
      sections={sections}
      itemKey={rowKey}
      renderHeading={({ title, total }) => (
        <Heading title={title}>
          <Text style={[a.label, { color: c.green }]}>{total}</Text>
        </Heading>
      )}
      renderItem={(e, last) => (
        <ExpenseRow
          row={e}
          detail={`${e.supplier} · ${e.projectName} · ${day(e.date)}`}
          last={last}
        />
      )}
    >
      {children}
      {!rows.length && <Text style={a.copy}>No expenses to show.</Text>}
    </DashboardList>
  )
}

const BillRow = memo(function BillRow({
  row,
  payable,
  last,
}: {
  row: Receipt
  payable: boolean
  last: boolean
}) {
  const late = lateText(row)
  return (
    <PersonRow
      name={receiptName(row) || row.supplier}
      avatar={initials(row.supplier)}
      detail={`${row.supplier} · ${row.projectName}`}
      amount={balance(row).toLocaleString("en-US")}
      note={late ?? due(row)}
      noteColor={late ? red : amber}
      last={last}
      onPress={() =>
        router.push(
          payable
            ? { pathname: "/expenses/pay", params: { id: row.id } }
            : `/expenses/${row.id}`
        )
      }
    />
  )
})

/** Oldest due date first. Tapping a bill records its payment. */
export function UnpaidBills({ rows, header, children }: ListProps) {
  const { data } = useWorkspace()
  const sections = useMemo(() => {
    const groups = groupRows(
      [...rows].sort((x, y) =>
        (x.dueDate ?? x.date).localeCompare(y.dueDate ?? y.date)
      ),
      (e) =>
        !e.dueDate ? "No due date" : due(e) === "Overdue" ? "Overdue" : "Due"
    )
    return ["Overdue", "Due", "No due date"].flatMap((title) => {
      const bills = groups.get(title)
      return bills
        ? [{ key: title, title, total: sumText(bills, balance), data: bills }]
        : []
    })
  }, [rows])
  return (
    <DashboardList
      header={header}
      sections={sections}
      itemKey={rowKey}
      renderHeading={({ title, total }) => (
        <Heading title={title}>
          <Text style={p.small}>{total}</Text>
        </Heading>
      )}
      renderItem={(e, last) => (
        <BillRow
          row={e}
          payable={data.canRecordExpenses && !!e.supplierId}
          last={last}
        />
      )}
    >
      {children}
      {!rows.length && <Text style={a.copy}>No unpaid bills.</Text>}
    </DashboardList>
  )
}
