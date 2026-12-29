import type { BillingInterval } from "./schemas"

/**
 * Billing days are calendar days in Kampala, written as YYYY-MM-DD so they
 * compare as text. Uganda keeps UTC+3 all year.
 */
const OFFSET = "+03:00"
const OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const MONTHS: Record<BillingInterval, number> = {
  monthly: 1,
  quarterly: 3,
  yearly: 12,
}

export function billingToday(now = new Date()) {
  return new Date(now.getTime() + OFFSET_MS).toISOString().slice(0, 10)
}

export function startOfBillingDay(day: string) {
  return new Date(`${day}T00:00:00${OFFSET}`)
}

export function addDays(day: string, days: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

export function daysBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS
}

/** `billingDay` may not exist in the target month, so it stops at the last day. */
function addMonths(day: string, months: number, billingDay: number) {
  const [year = 0, month = 1] = day.split("-").map(Number)
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return new Date(
    Date.UTC(year, month - 1 + months, Math.min(billingDay, lastDay))
  )
    .toISOString()
    .slice(0, 10)
}

/** The last `count` months as YYYY-MM, oldest first and ending with this one. */
export function recentMonths(count: number, now = new Date()) {
  const thisMonth = `${billingToday(now).slice(0, 7)}-01`
  return Array.from({ length: count }, (_, index) =>
    addMonths(thisMonth, index - count + 1, 1).slice(0, 7)
  )
}

type Cycle = { billingInterval: string; billingDay: number }

export function nextCycle(day: string, cycle: Cycle) {
  return addMonths(
    day,
    MONTHS[cycle.billingInterval as BillingInterval],
    cycle.billingDay
  )
}

export function previousCycle(day: string, cycle: Cycle) {
  return addMonths(
    day,
    -MONTHS[cycle.billingInterval as BillingInterval],
    cycle.billingDay
  )
}
