import { addDays } from "@workspace/api/schemas"
import { expect, it } from "vitest"
import {
  balance,
  cents,
  due,
  groupRows,
  lateText,
  type Receipt,
  today,
  totals,
} from "@/lib/ledger"

const receipt: Receipt = {
  id: "r",
  source: "expense",
  supplier: "Store",
  projectName: "Site",
  date: "2026-01-03",
  amount: 10.11,
  paid: 10.1,
  currency: "USD",
  status: "partial",
  items: [],
  payments: [],
  enteredBy: null,
  dueDate: "2001-01-01",
  photoUrl: null,
}
it("calculates exact balances per currency and ignores settled receipts", () => {
  expect(balance(receipt)).toBe(0.01)
  expect(
    totals([
      receipt,
      receipt,
      { ...receipt, currency: "UGX", amount: 3000, paid: 2500 },
      { ...receipt, paid: 12 },
    ])
  ).toEqual([
    { currency: "USD", amount: 0.02 },
    { currency: "UGX", amount: 500 },
  ])
  expect(due(receipt)).toBe("Overdue")
  expect(due({ ...receipt, paid: 10.11 })).toBe("Settled")
})
it("rejects negative amounts and fractions of a cent", () => {
  expect(cents("100.01")).toBe(10001)
  expect(cents("0.001")).toBe(0)
  expect(cents("-1")).toBe(0)
})
it("says how late an unpaid bill is", () => {
  const dueOn = (days: number) =>
    lateText({ ...receipt, dueDate: addDays(today(), days) })
  expect(dueOn(-6)).toBe("6 days late")
  expect(dueOn(-1)).toBe("1 day late")
  expect(dueOn(0)).toBeNull()
  expect(lateText({ ...receipt, paid: 10.11 })).toBeNull()
  expect(lateText({ ...receipt, dueDate: null })).toBeNull()
})
it("groups rows in the order each key first appears", () => {
  const row = (id: string, date: string) => ({ ...receipt, id, date })
  const groups = groupRows(
    [row("a", "2026-12-24"), row("b", "2026-11-02"), row("c", "2026-12-01")],
    (r) => r.date.slice(0, 7)
  )
  expect(
    Array.from(groups, ([key, rows]) => [key, rows.map((r) => r.id)])
  ).toEqual([
    ["2026-12", ["a", "c"]],
    ["2026-11", ["b"]],
  ])
})
