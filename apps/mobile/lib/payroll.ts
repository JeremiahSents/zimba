import {
  type PayBasis,
  type PayPeriod,
  type PayrollWorker,
  payBases,
  payBasisLabels,
  payPeriodOf,
  periodTypeOf,
} from "@workspace/api/schemas"
import { label } from "@/lib/format"
import { today } from "@/lib/ledger"

/** "day", from "Per day". */
export const unitOf = (basis: PayBasis) =>
  payBasisLabels[basis].slice(4).toLowerCase()
export const bases = payBases.map((key) => ({
  key,
  // "Per day" sits under a "Paid per" heading here.
  label: label(unitOf(key)),
}))

/** The week or month a worker is earning towards today. */
export const currentPeriod = (worker: Pick<PayrollWorker, "payBasis">) =>
  payPeriodOf(periodTypeOf(worker.payBasis), today())

const lastDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})
/** Weeks close on Sunday, months on their last day. */
export const dueToday = (period: PayPeriod) => today() === period.periodEnd
export const dueText = (period: PayPeriod) =>
  dueToday(period)
    ? "Due today"
    : period.periodType === "weekly"
      ? "Due Sunday"
      : `Due ${lastDay.format(new Date(period.periodEnd))}`

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
