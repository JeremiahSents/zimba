import { expect, it } from "vitest"
import { balance, cents, due, type Receipt, totals } from "@/lib/ledger"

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
