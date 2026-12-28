/** Every shilling: a bill is not the place for "1.5M". */
export function formatBillAmount(amountCents: number, currency = "UGX") {
  return `${currency} ${Math.round(amountCents / 100).toLocaleString("en-US")}`
}

/** Takes a YYYY-MM-DD billing day and never shifts it across a time zone. */
export function formatBillingDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
}

const INTERVAL_LABELS: Record<string, string> = {
  monthly: "every month",
  quarterly: "every 3 months",
  yearly: "every year",
}

export function describePlan(plan: {
  pricingModel: string
  amountCents: number
  currency: string
  billingInterval: string
}) {
  const amount = formatBillAmount(plan.amountCents, plan.currency)
  const unit = plan.pricingModel === "per_project" ? " per project" : ""
  return `${amount}${unit} ${INTERVAL_LABELS[plan.billingInterval]}`
}
