import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components"
import type { ReactNode } from "react"

export interface SubscriptionBillEmailProps {
  ownerName: string
  organizationName: string
  amount: string
  billingDate: string
  workspaceUrl: string
  /** "upcoming" warns before the billing day; "due" says it has arrived. */
  kind: "due" | "upcoming"
}

export const SubscriptionBillEmail = ({
  ownerName,
  organizationName,
  amount,
  billingDate,
  workspaceUrl,
  kind,
}: SubscriptionBillEmailProps): ReactNode => (
  <Html>
    <Head />
    <Preview>
      {kind === "due"
        ? `${organizationName} is locked until ${amount} is paid`
        : `Your Zimba bill is due on ${billingDate}`}
    </Preview>
    <Body style={body}>
      <Container style={container}>
        <Heading style={h1}>
          {kind === "due"
            ? "Your Zimba subscription is due"
            : `Your Zimba bill is due on ${billingDate}`}
        </Heading>
        <Section>
          <Text style={text}>Hello {ownerName},</Text>
          {kind === "due" ? (
            <Text style={text}>
              The subscription for <strong>{organizationName}</strong> is{" "}
              <strong>{amount}</strong>, due today. The workspace is locked for
              your team until it is paid. Your data is safe.
            </Text>
          ) : (
            <Text style={text}>
              The subscription for <strong>{organizationName}</strong> is about{" "}
              <strong>{amount}</strong> so far. The workspace will lock on{" "}
              {billingDate} until the bill is paid, and you can pay from that
              day.
            </Text>
          )}
          {kind === "due" ? (
            <Button href={workspaceUrl} style={button}>
              Pay now
            </Button>
          ) : null}
          <Text style={muted}>
            Need help? Write to support@zimba.app and we will sort it out.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

const body = {
  backgroundColor: "#f6f7f9",
  fontFamily: "Arial, sans-serif",
}

const container = {
  margin: "0 auto",
  padding: "32px 24px",
  backgroundColor: "#ffffff",
  maxWidth: "560px",
}

const h1 = {
  color: "#111827",
  fontSize: "24px",
  lineHeight: "32px",
}

const text = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "24px",
}

const button = {
  backgroundColor: "#111827",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "15px",
  padding: "12px 20px",
}

const muted = {
  color: "#6b7280",
  fontSize: "13px",
  lineHeight: "20px",
}

export default SubscriptionBillEmail
