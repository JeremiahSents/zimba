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
const daysUntil = (date: string) =>
  Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today())) / 86400000)
/** How long an overdue bill has waited, or null when it isn't overdue. */
export function lateText(row: Receipt) {
  if (!row.dueDate || due(row) !== "Overdue") return null
  const days = -daysUntil(row.dueDate)
  return `${days} ${days === 1 ? "day" : "days"} late`
}
export function due(row: Receipt) {
  if (!balance(row)) return "Settled"
  if (!row.dueDate) return row.paid ? "Partial" : "Owed"
  const days = daysUntil(row.dueDate)
  return days < 0 ? "Overdue" : days === 0 ? "Due today" : `Due in ${days}d`
}
/** Groups rows by key, in the order each key first appears. */
export function groupRows(rows: Receipt[], key: (row: Receipt) => string) {
  const groups = new Map<string, Receipt[]>()
  for (const row of rows) {
    const group = groups.get(key(row))
    if (group) group.push(row)
    else groups.set(key(row), [row])
  }
  return groups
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
