import { onboardingApplicationSchema } from "@workspace/api/schemas"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import Svg, { Circle, Path } from "react-native-svg"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { requestAccess } from "@/core/auth/client"

const steps = ["Your details", "Your company", "Review"]
const sizes = ["1–10 people", "11–50 people", "51–200 people", "201+ people"]
export function RequestAccess({ close }: { close: () => void }) {
  const [step, setStep] = useState(0)
  const [values, set] = useState({
    fullName: "",
    email: "",
    companyName: "",
    phone: "",
    teamSize: "",
    useCase: "",
  })
  const [selecting, select] = useState(false)
  const [busy, sending] = useState(false)
  const [error, fail] = useState("")
  function field(name: keyof typeof values) {
    return {
      value: values[name],
      onChangeText: (value: string) => {
        set({ ...values, [name]: value })
        fail("")
      },
    }
  }
  async function next() {
    if (busy) return
    fail("")
    const data = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, v.trim()])
    )
    const parsed = onboardingApplicationSchema.safeParse(data)
    if (!parsed.success) {
      const problem = parsed.error.issues.find(
        (issue) =>
          step > 0 || ["email", "fullName"].includes(String(issue.path[0]))
      )
      if (problem) {
        fail(
          problem.path[0] === "email"
            ? "Enter a valid work email."
            : problem.path[0] === "fullName"
              ? "Enter your full name."
              : "Enter a company name between 2 and 120 characters."
        )
        return
      }
    }
    if (step < 2) {
      setStep(step + 1)
      return
    }
    sending(true)
    try {
      await requestAccess(data)
      setStep(3)
    } catch (e) {
      fail(
        e instanceof Error ? e.message : "Check your connection and try again."
      )
    } finally {
      sending(false)
    }
  }
  if (step === 3)
    return (
      <Screen>
        <View style={{ gap: 16, paddingTop: 32 }}>
          <View
            style={{
              width: 64,
              height: 64,
              backgroundColor: c.mint,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 8,
            }}
          >
            <Svg
              width={28}
              height={28}
              viewBox="0 0 24 24"
              stroke={c.green}
              fill="none"
              strokeWidth={2}
            >
              <Circle cx={12} cy={12} r={10} />
              <Path d="M12 6v6l4 2" />
            </Svg>
          </View>
          <Text style={a.title}>
            We're reviewing {values.companyName.trim()}
          </Text>
          <Text style={a.copy}>
            We'll email <Text style={a.label}>{values.email.trim()}</Text> as
            soon as your workspace is approved.
          </Text>
          <View style={{ marginTop: 16 }}>
            {[
              ["Request sent", "We received your company details."],
              ["Under review", "Usually within one working day"],
              ["Create your password", "Then open your workspace"],
            ].map(([title, note], i) => (
              <View
                key={title}
                style={[a.row, { alignItems: "flex-start", minHeight: 66 }]}
              >
                <View style={{ alignItems: "center", alignSelf: "stretch" }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      borderWidth: 2,
                      borderColor: i === 2 ? c.line : c.green,
                      backgroundColor:
                        i === 0 ? c.green : i === 1 ? c.mint : "white",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {i === 0 ? (
                      <Text style={{ color: "white" }}>✓</Text>
                    ) : i === 1 ? (
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: c.green,
                        }}
                      />
                    ) : null}
                  </View>
                  {i < 2 && (
                    <View
                      style={{
                        width: 2,
                        flex: 1,
                        backgroundColor: i ? c.line : c.green,
                      }}
                    />
                  )}
                </View>
                <View style={{ flex: 1, paddingBottom: 16 }}>
                  <Text style={a.label}>{title}</Text>
                  <Text style={a.copy}>{note}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={a.footer}>
          <Action label="Back to welcome" quiet onPress={close} />
        </View>
      </Screen>
    )
  return (
    <Screen
      title="Request access"
      back={() => {
        if (busy) return
        fail("")
        select(false)
        if (step) setStep(step - 1)
        else close()
      }}
    >
      <View style={{ gap: 16 }}>
        <View style={[a.row, { gap: 6 }]}>
          {steps.map((s, i) => (
            <View
              key={s}
              style={{
                height: 4,
                flex: 1,
                borderRadius: 3,
                backgroundColor: i <= step ? c.green : c.line,
              }}
            />
          ))}
        </View>
        <View style={{ gap: 6, marginBottom: 6 }}>
          <Text
            style={[
              a.label,
              { fontSize: 12, color: c.green, textTransform: "uppercase" },
            ]}
          >
            Step {step + 1} of 3 · {steps[step]}
          </Text>
          <Text
            style={[
              a.title,
              { fontSize: 22, lineHeight: 28, letterSpacing: -0.6 },
            ]}
          >
            {
              [
                "Tell us about yourself",
                "Tell us about your company",
                "Check your details",
              ][step]
            }
          </Text>
          <Text style={a.copy}>
            {
              [
                "Use the email where you want to receive your invitation.",
                "We review every workspace by hand, usually within one working day.",
                "Go back to edit your details before sending.",
              ][step]
            }
          </Text>
        </View>
        {step === 0 ? (
          <>
            <Field
              label="Full name"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={100}
              {...field("fullName")}
            />
            <Field
              label="Work email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              {...field("email")}
            />
          </>
        ) : step === 1 ? (
          <>
            <Field
              label="Company name"
              maxLength={120}
              {...field("companyName")}
            />
            <Field
              label="Phone"
              maxLength={50}
              keyboardType="phone-pad"
              {...field("phone")}
            />
            <View style={{ gap: 6 }}>
              <Text style={a.label}>Team size</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: selecting }}
                style={[a.field, { justifyContent: "space-between" }]}
                onPress={() => select(!selecting)}
              >
                <Text
                  style={[a.copy, { color: values.teamSize ? c.ink : c.muted }]}
                >
                  {values.teamSize || "Select team size"}
                </Text>
                <Svg width={18} height={18}>
                  <Path
                    d="M4 7l5 5 5-5"
                    stroke={c.muted}
                    strokeWidth={1.6}
                    fill="none"
                  />
                </Svg>
              </Pressable>
              {selecting &&
                [...sizes, "Skip"].map((size) => (
                  <Action
                    key={size}
                    quiet
                    label={size}
                    onPress={() => {
                      field("teamSize").onChangeText(
                        size === "Skip" ? "" : size
                      )
                      select(false)
                    }}
                  />
                ))}
            </View>
            <Field
              label="What will you track first?"
              maxLength={2000}
              {...field("useCase")}
            />
            <Text style={[a.copy, { fontSize: 12, marginTop: -12 }]}>
              Helps us set up your first project.
            </Text>
          </>
        ) : (
          <View>
            {[
              ["Full name", values.fullName],
              ["Work email", values.email],
              ["Company name", values.companyName],
              ["Phone", values.phone],
              ["Team size", values.teamSize],
              ["First project", values.useCase],
            ].map(([label, value]) =>
              value.trim() ? (
                <View
                  key={label}
                  style={{
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderColor: c.line,
                  }}
                >
                  <Text style={a.copy}>{label}</Text>
                  <Text style={a.label}>{value.trim()}</Text>
                </View>
              ) : null
            )}
          </View>
        )}
        {error && (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        )}
      </View>
      <View style={a.footer}>
        <View
          style={{
            height: 1,
            backgroundColor: c.line,
            marginHorizontal: -16,
            marginBottom: 8,
          }}
        />
        <Action
          label={busy ? "Sending…" : step === 2 ? "Send request" : "Continue"}
          onPress={next}
          disabled={busy}
        />
      </View>
    </Screen>
  )
}
