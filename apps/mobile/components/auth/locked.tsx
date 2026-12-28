import {
  type MobileBilling,
  mobileMoneyPhoneSchema,
  type PaywallDto,
} from "@workspace/api/schemas"
import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Linking, Text, View } from "react-native"
import { Action, a, Field, Logo, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { loadBilling, payBill, SessionError } from "@/core/auth/client"
import { day, money } from "@/lib/format"

const POLL_MS = 5_000

/** Stands in for a workspace whose subscription is unpaid. */
export function Locked({
  slug,
  open,
  choose,
  logout,
  expire,
}: {
  slug: string
  open: (slug: string) => void
  choose: () => void
  logout: () => void
  expire: (error: SessionError) => void
}) {
  const [billing, setBilling] = useState<MobileBilling | null>(null)
  const [phone, setPhone] = useState("")
  const [error, setError] = useState("")
  const [sending, setSending] = useState(false)
  const paywall = billing?.paywall
  const waiting = paywall?.payment?.status === "pending"

  const show = useCallback(
    (next: MobileBilling) => {
      setError("")
      if (next.paywall) setBilling(next)
      else open(slug)
    },
    [open, slug]
  )
  const fail = useCallback(
    (reason: unknown) => {
      if (reason instanceof SessionError) expire(reason)
      else
        setError(
          reason instanceof Error && reason.message
            ? reason.message
            : "Couldn’t reach Zimba. Please try again."
        )
    },
    [expire]
  )

  // The first check also picks up a payment approved while the app was closed.
  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function check() {
      try {
        const next = await loadBilling(slug)
        if (!stopped) show(next)
      } catch (reason) {
        if (!stopped) fail(reason)
      }
      if (!stopped && waiting) timer = setTimeout(check, POLL_MS)
    }
    void check()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [slug, waiting, show, fail])

  async function pay() {
    const parsed = mobileMoneyPhoneSchema.safeParse(phone)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the number.")
      return
    }
    setSending(true)
    try {
      show(await payBill(slug, phone))
    } catch (reason) {
      fail(reason)
    } finally {
      setSending(false)
    }
  }

  const firstName = billing?.userName.trim().split(/\s+/)[0]
  const amount =
    paywall?.invoices[0] &&
    money(paywall.invoices[0].amountCents / 100, paywall.currency)
  const canPayHere = paywall?.canPay && paywall.paysOnline

  return (
    <Screen>
      <View style={{ paddingTop: 44, gap: 8 }}>
        <Logo />
        <Text style={[a.title, { marginTop: 12 }]}>
          {firstName
            ? `Hey ${firstName}, your account is on hold`
            : "Your account is on hold"}
        </Text>
        {paywall ? (
          <Text style={a.copy}>
            {paywall.canPay
              ? `The ${billing?.organizationName} subscription is due. Please pay ${amount} to open it again, or contact support. Your data is safe.`
              : `The ${billing?.organizationName} subscription is due. Ask the workspace owner to pay so you can get back in. Your data is safe.`}
          </Text>
        ) : error ? null : (
          <ActivityIndicator
            color={c.green}
            style={{ marginTop: 24 }}
            accessibilityLabel="Loading your bill"
          />
        )}
      </View>
      {paywall?.canPay && <Bills paywall={paywall} />}
      <View style={{ marginTop: 24, gap: 16 }}>
        {canPayHere && waiting && (
          <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
            <View style={a.row}>
              <ActivityIndicator color={c.green} />
              <Text style={[a.label, { fontSize: 15 }]}>
                Approve the payment on your phone
              </Text>
            </View>
            <Text style={a.copy}>
              We sent a prompt to +{paywall.payment?.phone}. Enter your mobile
              money PIN, then come back here. Your workspace opens by itself.
            </Text>
          </View>
        )}
        {canPayHere && !waiting && (
          <>
            {paywall.payment?.status === "unconfirmed" && (
              <Text accessibilityRole="alert" style={a.error}>
                We couldn’t confirm your last payment. If money left your
                account, contact support before you pay again.
              </Text>
            )}
            {paywall.payment?.status === "failed" && (
              <Text accessibilityRole="alert" style={a.error}>
                Your last payment didn’t go through. No money was collected.
              </Text>
            )}
            <Field
              label="MTN or Airtel number"
              placeholder="0772 123 456"
              keyboardType="phone-pad"
              autoComplete="tel"
              value={phone}
              onChangeText={setPhone}
            />
          </>
        )}
        {error !== "" && (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        )}
        {canPayHere && !waiting && (
          <Action
            label={sending ? "Sending prompt…" : `Pay ${amount} now`}
            disabled={sending || !phone.trim()}
            onPress={() => void pay()}
          />
        )}
      </View>
      <View style={a.footer}>
        {!waiting && !canPayHere && (
          <Action label="Check again" onPress={() => open(slug)} />
        )}
        <Action
          quiet
          label="Contact support"
          onPress={() =>
            void Linking.openURL(
              `mailto:support@zimba.app?subject=${encodeURIComponent(`Zimba subscription for ${billing?.organizationName ?? slug}`)}`
            ).catch(() =>
              setError("Write to support@zimba.app and we will help.")
            )
          }
        />
        <Action quiet label="Switch workspace" onPress={choose} />
        <Action quiet label="Sign out" onPress={logout} />
      </View>
    </Screen>
  )
}

function Bills({ paywall }: { paywall: PaywallDto }) {
  return (
    <View style={{ marginTop: 24, borderTopWidth: 1, borderColor: c.line }}>
      {paywall.invoices.map((invoice) => (
        <View
          key={invoice.id}
          style={[
            a.row,
            {
              justifyContent: "space-between",
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderColor: c.line,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={a.label}>
              {day(invoice.periodStart)} to {day(invoice.periodEnd)}
            </Text>
            {invoice.projectCount !== null && (
              <Text style={[a.copy, { fontSize: 14 }]}>
                {invoice.projectCount}{" "}
                {invoice.projectCount === 1 ? "project" : "projects"} at{" "}
                {money(invoice.unitAmountCents / 100, paywall.currency)} each
              </Text>
            )}
          </View>
          <Text style={[a.label, { fontSize: 15 }]}>
            {money(invoice.amountCents / 100, paywall.currency)}
          </Text>
        </View>
      ))}
      {paywall.invoices.length > 1 && (
        <View
          style={[
            a.row,
            { justifyContent: "space-between", paddingVertical: 14 },
          ]}
        >
          <Text style={[a.copy, { flex: 1 }]}>
            Total due, paid one bill at a time
          </Text>
          <Text style={[a.label, { fontSize: 15 }]}>
            {money(paywall.totalCents / 100, paywall.currency)}
          </Text>
        </View>
      )}
    </View>
  )
}
