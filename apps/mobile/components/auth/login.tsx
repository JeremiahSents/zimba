import { useState } from "react"
import { Linking, Text, View } from "react-native"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { origin } from "@/core/auth/client"
import type { SocialProvider } from "@/core/auth/social"
import { RequestAccess } from "./request-access"
import { SocialButtons } from "./social-buttons"
import { Welcome } from "./welcome"

export function Login({
  submit,
  social,
  message,
}: {
  submit: (email: string, password: string) => void
  social: (provider: SocialProvider) => void
  message: string
}) {
  const [page, show] = useState<"welcome" | "login" | "request">(
    message ? "login" : "welcome"
  )
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const disabled = !email.trim() || !password
  if (page === "welcome")
    return (
      <Welcome
        login={() => show("login")}
        request={() => show("request")}
        social={social}
        message={message}
      />
    )
  if (page === "request") return <RequestAccess close={() => show("welcome")} />
  return (
    <Screen
      back={() => {
        setPassword("")
        show("welcome")
      }}
    >
      <Text style={a.title}>Welcome back</Text>
      <Text style={[a.copy, { marginTop: 6, marginBottom: 24 }]}>
        Sign in to your company workspace.
      </Text>
      <View style={{ gap: 16 }}>
        {message && (
          <Text accessibilityRole="alert" style={a.error}>
            {message}
          </Text>
        )}
        <Field
          label="Work email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Password"
          autoComplete="current-password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => {
            if (!disabled) submit(email, password)
          }}
        />
        <Text
          accessibilityRole="link"
          style={[
            a.label,
            { textAlign: "right", color: c.green, minHeight: 44 },
          ]}
          onPress={() => Linking.openURL(`${origin}/forgot-password`)}
        >
          Forgot password?
        </Text>
      </View>
      <View style={a.footer}>
        <Action
          label="Sign in"
          disabled={disabled}
          onPress={() => submit(email, password)}
        />
        <SocialButtons onSelect={social} />
        <Action
          quiet
          label="Privacy policy"
          onPress={() => Linking.openURL("https://zimba.digital/privacy")}
        />
        <Text
          accessibilityRole="button"
          style={[
            a.copy,
            { textAlign: "center", fontSize: 14, paddingVertical: 12 },
          ]}
          onPress={() => {
            setPassword("")
            show("request")
          }}
        >
          New to Zimba?{" "}
          <Text style={[a.label, { color: c.green }]}>Request access</Text>
        </Text>
      </View>
    </Screen>
  )
}
