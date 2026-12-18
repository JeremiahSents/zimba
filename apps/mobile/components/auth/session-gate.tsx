import type { MobileWorkspace, MobileWorkspaces } from "@workspace/api/schemas"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import {
  ActivityIndicator,
  AppState,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { colors, Page, s } from "@/components/shared/ui"
import {
  AccessError,
  listWorkspaces,
  loadWorkspace,
  origin,
  SessionError,
  signIn,
  signOut,
} from "@/core/auth/client"
import { WorkspaceContext } from "@/core/workspace/context"
import { label } from "@/lib/format"

type Screen =
  | { kind: "loading" }
  | { kind: "login"; message: string }
  | { kind: "picker"; account: MobileWorkspaces }
  | { kind: "ready"; data: MobileWorkspace }
  | { kind: "error"; message: string }

export function SessionGate({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>({ kind: "loading" })
  const busy = useRef(false)
  const run = useCallback(async (action: () => Promise<Screen>) => {
    if (busy.current) return
    busy.current = true
    setScreen({ kind: "loading" })
    try {
      setScreen(await action())
    } catch (error) {
      if (error instanceof SessionError)
        setScreen({ kind: "login", message: error.message })
      else
        setScreen({
          kind: "error",
          message:
            error instanceof AccessError
              ? error.message
              : "Couldn’t load Zimba. Check your connection and try again.",
        })
    } finally {
      busy.current = false
    }
  }, [])
  const choose = useCallback(
    () =>
      run(async () => ({ kind: "picker", account: await listWorkspaces() })),
    [run]
  )
  const open = useCallback(
    (slug: string) =>
      run(async () => ({ kind: "ready", data: await loadWorkspace(slug) })),
    [run]
  )
  const logout = () =>
    run(async () => {
      try {
        await signOut()
        return { kind: "login", message: "" }
      } catch {
        return {
          kind: "login",
          message:
            "Could not confirm server sign-out. Check your connection and revoke the session from your account.",
        }
      }
    })
  useEffect(() => {
    void choose()
  }, [choose])
  useEffect(() => {
    if (screen.kind !== "ready") return
    const { slug, grantExpiresAt } = screen.data
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void open(slug)
    })
    const timer = grantExpiresAt
      ? setTimeout(
          choose,
          Math.max(
            0,
            Math.min(2147483647, Date.parse(grantExpiresAt) - Date.now())
          )
        )
      : undefined
    return () => {
      subscription.remove()
      clearTimeout(timer)
    }
  }, [screen, open, choose])

  if (screen.kind === "ready")
    return (
      <WorkspaceContext.Provider
        key={screen.data.slug}
        value={{
          data: screen.data,
          switchWorkspace: choose,
          refresh: () => open(screen.data.slug),
        }}
      >
        {children}
      </WorkspaceContext.Provider>
    )
  if (screen.kind === "loading")
    return (
      <View
        style={{ flex: 1, justifyContent: "center", backgroundColor: "white" }}
      >
        <ActivityIndicator
          color={colors.green}
          accessibilityLabel="Loading Zimba"
        />
      </View>
    )
  if (screen.kind === "login")
    return (
      <Login
        message={screen.message}
        submit={(email, password) =>
          run(async () => {
            await signIn(email, password)
            return { kind: "picker", account: await listWorkspaces() }
          })
        }
      />
    )
  return (
    <Page title="Workspaces" standalone>
      {screen.kind === "error" ? (
        <Text style={s.note}>{screen.message}</Text>
      ) : (
        <>
          <Text style={s.note}>Signed in as {screen.account.email}</Text>
          {screen.account.workspaces.length === 0 && (
            <Text style={s.body}>
              No active workspaces. If you requested access, check again after
              approval.
            </Text>
          )}
          {screen.account.workspaces.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.slug}
              onPress={() => open(item.slug)}
              style={s.card}
            >
              <Text style={s.heading}>{item.organizationName}</Text>
              <Text style={s.note}>
                {label(item.role)}
                {item.viaGrant ? " · Temporary access" : ""}
              </Text>
            </Pressable>
          ))}
        </>
      )}
      <Text accessibilityRole="button" style={s.link} onPress={choose}>
        Refresh workspaces
      </Text>
      <Text accessibilityRole="button" style={s.link} onPress={logout}>
        Sign out
      </Text>
    </Page>
  )
}

function Login({
  submit,
  message,
}: {
  submit: (email: string, password: string) => void
  message: string
}) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const disabled = !email.trim() || !password
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <Page standalone>
        <Image
          source={require("../../assets/icon.png")}
          style={{ width: 60, height: 60, marginTop: 36 }}
        />
        <Text style={s.title}>Sign in to Zimba</Text>
        <Text style={s.note}>Use your workspace email and password.</Text>
        {message && (
          <Text accessibilityRole="alert" style={{ color: "#983621" }}>
            {message}
          </Text>
        )}
        <TextInput
          style={s.search}
          placeholderTextColor={colors.muted}
          placeholder="Email"
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={s.search}
          placeholderTextColor={colors.muted}
          placeholder="Password"
          accessibilityLabel="Password"
          autoComplete="current-password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => {
            if (!disabled) submit(email, password)
          }}
        />
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => submit(email, password)}
          style={{
            padding: 16,
            borderRadius: 12,
            backgroundColor: colors.green,
            opacity: disabled ? 0.55 : 1,
          }}
        >
          <Text style={[s.body, { textAlign: "center", color: "white" }]}>
            Sign in
          </Text>
        </Pressable>
        <Text
          accessibilityRole="link"
          style={s.link}
          onPress={() => Linking.openURL(`${origin}/forgot-password`)}
        >
          Forgot password?
        </Text>
        <Text
          accessibilityRole="link"
          style={s.link}
          onPress={() => Linking.openURL("https://zimba.digital/privacy")}
        >
          Privacy policy
        </Text>
      </Page>
    </KeyboardAvoidingView>
  )
}
