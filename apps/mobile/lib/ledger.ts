import type { MobileWorkspace } from "@workspace/api/schemas"
export type Receipt = MobileWorkspace["expenses"][number]
export type Supplier = MobileWorkspace["suppliers"][number]
export function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}
export function balance(row: Receipt) {
  return (
    Math.max(0, Math.round(row.amount * 100) - Math.round(row.paid * 100)) / 100
  )
}
export function totals(rows: Receipt[], value = balance) {
  const map = new Map<string, number>()
  for (const row of rows) {
    const cents = Math.round(value(row) * 100)
    if (cents) map.set(row.currency, (map.get(row.currency) ?? 0) + cents)
  }
  return Array.from(map, ([currency, cents]) => ({
    currency,
    amount: cents / 100,
  }))
}
export function due(row: Receipt) {
  if (!balance(row)) return "Settled"
  if (!row.dueDate) return row.paid ? "Partial" : "Owed"
  const days = Math.round(
    (Date.parse(row.dueDate.slice(0, 10)) - Date.parse(today())) / 86400000
  )
  return days < 0 ? "Overdue" : days === 0 ? "Due today" : `Due in ${days}d`
}
export function receiptName(row: Receipt) {
  return row.items.map((i) => i.description).join(", ")
}
export function cents(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value.trim())
    ? Math.round(Number(value) * 100)
    : 0
}
export const methods = ["Cash", "Mobile money", "Bank"]
export function methodKey(method: string): "cash" | "bank" | "mobile_money" {
  return method === "Cash"
    ? "cash"
    : method === "Bank"
      ? "bank"
      : "mobile_money"
}
