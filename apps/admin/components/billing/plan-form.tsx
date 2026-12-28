"use client"

import type { OrganizationBillingDto } from "@workspace/api"
import type { BillingInterval, PricingModel } from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { toast } from "@workspace/ui/components/sonner"
import { type FormEvent, useState, useTransition } from "react"
import {
  removeSubscriptionAction,
  saveSubscriptionAction,
} from "@/core/billing/actions"

const PRICING: Record<PricingModel, string> = {
  flat: "One fee for all projects",
  per_project: "Fee per project",
}
const INTERVALS: Record<BillingInterval, string> = {
  monthly: "Monthly",
  quarterly: "Every 3 months",
  yearly: "Yearly",
}

export function PlanForm({
  organizationId,
  plan,
  canManage,
  today,
}: {
  organizationId: string
  plan: OrganizationBillingDto["plan"]
  canManage: boolean
  today: string
}) {
  const [pending, startTransition] = useTransition()
  const [pricingModel, setPricingModel] = useState<PricingModel>(
    (plan?.pricingModel as PricingModel) ?? "flat"
  )
  const [interval, setInterval] = useState<BillingInterval>(
    (plan?.billingInterval as BillingInterval) ?? "monthly"
  )

  const [billingDate, setBillingDate] = useState(plan?.nextBillingDate ?? "")
  const billsNow = billingDate !== "" && billingDate <= today

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    startTransition(async () => {
      const result = await saveSubscriptionAction({
        organizationId,
        pricingModel,
        amount: Number(form.get("amount")),
        billingInterval: interval,
        nextBillingDate: String(form.get("nextBillingDate")),
      })
      if (!result.success) {
        toast.error(result.error.message)
        return
      }
      setBillingDate("")
      if (result.data > 0)
        toast.success("Plan saved. The workspace is locked until it is paid.")
      else if (billsNow)
        toast.success("Plan saved. No projects to charge for, so no bill.")
      else toast.success("Plan saved.")
    })
  }

  function remove() {
    startTransition(async () => {
      const result = await removeSubscriptionAction(organizationId)
      if (result.success)
        toast.success("Plan removed. No new invoices will be created.")
      else toast.error(result.error.message)
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Subscription plan</CardTitle>
        <CardDescription>
          Each bill covers the period that just ended, and the workspace locks
          that day until it is paid.
          {pricingModel === "per_project"
            ? " Every project that was active at any point in the period is charged, including ones archived or deleted since."
            : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save}>
          <fieldset
            disabled={!canManage || pending}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="pricing-model">Pricing</Label>
              <Select
                items={PRICING}
                value={pricingModel}
                disabled={!canManage || pending}
                onValueChange={(value) => value && setPricingModel(value)}
              >
                <SelectTrigger id="pricing-model" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRICING).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="amount">
                {pricingModel === "flat"
                  ? "Amount (UGX)"
                  : "Amount per project (UGX)"}
              </Label>
              <Input
                key={plan?.amountCents}
                id="amount"
                name="amount"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                defaultValue={plan ? plan.amountCents / 100 : undefined}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="billing-interval">Billing cycle</Label>
              <Select
                items={INTERVALS}
                value={interval}
                disabled={!canManage || pending}
                onValueChange={(value) => value && setInterval(value)}
              >
                <SelectTrigger id="billing-interval" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(INTERVALS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="next-billing-date">
                {plan ? "Next billing date" : "First billing date"}
              </Label>
              <Input
                key={plan?.nextBillingDate}
                id="next-billing-date"
                name="nextBillingDate"
                type="date"
                onChange={(event) => setBillingDate(event.target.value)}
                defaultValue={plan?.nextBillingDate}
                required
              />
            </div>
            {canManage ? (
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit">
                  {pending
                    ? "Saving…"
                    : billsNow
                      ? "Bill and lock now"
                      : plan
                        ? "Save plan"
                        : "Start billing"}
                </Button>
                {plan ? (
                  <Button type="button" variant="outline" onClick={remove}>
                    Stop billing
                  </Button>
                ) : null}
              </div>
            ) : null}
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
