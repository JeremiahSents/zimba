"use client"

import type { PaywallDto } from "@workspace/api"
import { mobileMoneyPhoneSchema } from "@workspace/api/schemas"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { toast } from "@workspace/ui/components/sonner"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react"
import { checkPaymentAction, payInvoiceAction } from "@/core/billing/actions"
import { authClient } from "@/lib/auth-client"
import { formatMoney, formatShortDate } from "@/lib/format"

const POLL_MS = 5_000

type PaywallProps = {
  organizationName: string
  initial: PaywallDto
  otherWorkspaces: Array<{ slug: string; organizationName: string }>
}

export function Paywall({
  organizationName,
  initial,
  otherWorkspaces,
}: PaywallProps) {
  const router = useRouter()
  const [paywall, setPaywall] = useState(initial)
  const [sending, startSending] = useTransition()
  const { canPay, paysOnline, invoices, payment } = paywall
  const waiting = payment?.status === "pending"
  const current = invoices[0]

  const show = useCallback(
    (next: PaywallDto | null) => {
      if (next) return setPaywall(next)
      toast.success("Payment received. Your workspace is open.")
      router.refresh()
    },
    [router]
  )

  // One check on arrival picks up a payment approved after the page was closed.
  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function check() {
      const result = await checkPaymentAction().catch(() => null)
      if (stopped) return
      if (result?.success) show(result.data)
      if (waiting) timer = setTimeout(check, POLL_MS)
    }
    void check()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [waiting, show])

  function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const phone = String(new FormData(event.currentTarget).get("phone"))
    const parsed = mobileMoneyPhoneSchema.safeParse(phone)
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the number.")
      return
    }
    startSending(async () => {
      const result = await payInvoiceAction({ phone })
      if (!result.success) {
        toast.error(result.error.message)
        return
      }
      if (result.data?.payment?.status === "failed")
        toast.error(
          result.data.payment.note ?? "The payment did not go through."
        )
      show(result.data)
    })
  }

  async function signOut() {
    await authClient.signOut().catch(console.error)
    router.push("/login")
    router.refresh()
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <Image
            src="/logo-landing.png"
            alt="Zimba"
            width={32}
            height={32}
            className="mx-auto size-8"
          />
          <CardTitle className="mt-2">
            The {organizationName} subscription is due
          </CardTitle>
          <CardDescription>
            {canPay
              ? "Pay to open the workspace again for you and your team. Your data is safe."
              : "Ask the workspace owner to pay so your team can get back in. Your data is safe."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {canPay ? <Bills paywall={paywall} /> : null}
          {canPay && paysOnline && waiting ? (
            <div role="status" className="text-center text-sm">
              <p className="font-medium">Approve the payment on your phone</p>
              <p className="mt-1 text-muted-foreground">
                We sent a prompt to +{payment.phone}. Enter your mobile money
                PIN, and this page will open your workspace.
              </p>
            </div>
          ) : null}
          {canPay && paysOnline && !waiting && current ? (
            <form className="flex flex-col gap-3" onSubmit={pay}>
              {payment?.status === "unconfirmed" ? (
                <p role="alert" className="text-destructive text-sm">
                  We couldn’t confirm your last payment. If money left your
                  account, contact support before you pay again.
                </p>
              ) : null}
              {payment?.status === "failed" ? (
                <p role="alert" className="text-destructive text-sm">
                  Your last payment didn’t go through. No money was collected.
                </p>
              ) : null}
              <div className="flex flex-col gap-2">
                <Label htmlFor="phone">MTN or Airtel number</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="0772 123 456"
                  required
                />
              </div>
              <Button type="submit" disabled={sending}>
                {sending
                  ? "Sending prompt…"
                  : `Pay ${formatMoney(current.amountCents / 100)}`}
              </Button>
            </form>
          ) : null}
          <a
            href={`mailto:support@zimba.app?subject=${encodeURIComponent(`Zimba subscription for ${organizationName}`)}`}
            className={buttonVariants({ variant: "outline" })}
          >
            Contact support
          </a>
        </CardContent>
      </Card>
      <nav
        aria-label="Leave this workspace"
        className="flex flex-wrap justify-center gap-2"
      >
        {otherWorkspaces.map((workspace) => (
          <Link
            key={workspace.slug}
            href={`/${workspace.slug}/home`}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Open {workspace.organizationName}
          </Link>
        ))}
        <Button variant="ghost" size="sm" onClick={signOut}>
          Sign out
        </Button>
      </nav>
    </main>
  )
}

function Bills({ paywall }: { paywall: PaywallDto }) {
  return (
    <dl className="flex flex-col gap-3 text-sm">
      {paywall.invoices.map((invoice) => (
        <div key={invoice.id} className="flex justify-between gap-4">
          <dt>
            {formatShortDate(invoice.periodStart)} to{" "}
            {formatShortDate(invoice.periodEnd)}
            {invoice.projectCount === null ? null : (
              <span className="block text-muted-foreground text-xs">
                {invoice.projectCount}{" "}
                {invoice.projectCount === 1 ? "project" : "projects"} at{" "}
                {formatMoney(invoice.unitAmountCents / 100)} each
              </span>
            )}
          </dt>
          <dd className="font-medium tabular-nums">
            {formatMoney(invoice.amountCents / 100)}
          </dd>
        </div>
      ))}
      {paywall.invoices.length > 1 ? (
        <div className="flex justify-between gap-4 border-t pt-3 font-medium">
          <dt>Total due, paid one bill at a time</dt>
          <dd className="tabular-nums">
            {formatMoney(paywall.totalCents / 100)}
          </dd>
        </div>
      ) : null}
    </dl>
  )
}
