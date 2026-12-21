import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular"
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold"
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold"
import type { MobileWorkspace, MobileWorkspaces } from "@workspace/api/schemas"
import { useFonts } from "expo-font"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { ActivityIndicator, AppState, View } from "react-native"
import { colors } from "@/components/shared/ui"
import {
  AccessError,
  deleteAccount,
  listWorkspaces,
  loadWorkspace,
  preferredWorkspace,
  rememberWorkspace,
  SessionError,
  signIn,
  signInWithSocial,
  signOut,
} from "@/core/auth/client"
import {
  type SocialIdentity,
  type SocialProvider,
  signInWithApple,
  signInWithGoogle,
} from "@/core/auth/social"
import { WorkspaceContext } from "@/core/workspace/context"
import { Login } from "./login"
import { WorkspacePicker } from "./workspace-picker"

type Screen =
  | { kind: "loading" }
  | { kind: "login"; message: string }
  | { kind: "picker"; account: MobileWorkspaces }
  | { kind: "ready"; data: MobileWorkspace }
  | { kind: "error"; message: string }

export function SessionGate({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>({ kind: "loading" })
  const [loaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_600SemiBold,
    Geist_700Bold,
  })
  const last = useRef<string | undefined>(undefined)
  const busy = useRef(false)
  const [lastProject, selectProject] = useState("")
  const run = useCallback(
    async (action: () => Promise<Screen>, keepScreen = false) => {
      if (busy.current) return
      busy.current = true
      if (!keepScreen) setScreen({ kind: "loading" })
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
    },
    []
  )
  const resume = useCallback(async (): Promise<Screen> => {
    const account = await listWorkspaces()
    last.current = await preferredWorkspace(account)
    if (last.current)
      return { kind: "ready", data: await loadWorkspace(last.current) }
    return { kind: "picker", account }
  }, [])
  const choose = useCallback(
    () =>
      run(async () => ({ kind: "picker", account: await listWorkspaces() })),
    [run]
  )
  const open = useCallback(
    (slug: string) =>
      run(
        async () => ({ kind: "ready", data: await loadWorkspace(slug) }),
        true
      ),
    [run]
  )
  const social = useCallback(
    async (provider: SocialProvider) => {
      if (busy.current) return
      let identity: SocialIdentity | null
      try {
        identity =
          provider === "google"
            ? await signInWithGoogle()
            : await signInWithApple()
      } catch (error) {
        setScreen({
          kind: "login",
          message:
            error instanceof Error && error.message
              ? error.message
              : "Could not start sign-in. Please try again.",
        })
        return
      }
      if (!identity) return
      await run(async () => {
        await signInWithSocial(identity)
        return resume()
      })
    },
    [run, resume]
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
    void run(resume)
  }, [run, resume])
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
          lastProject,
          selectProject,
          switchWorkspace: choose,
          logout,
          deleteAccount: async () => {
            await deleteAccount()
            setScreen({
              kind: "login",
              message: "Your account has been deleted.",
            })
          },
          afterSave: () =>
            run(
              async () => ({
                kind: "ready",
                data: await loadWorkspace(screen.data.slug),
              }),
              true
            ),
          refresh: () => open(screen.data.slug),
        }}
      >
        {children}
      </WorkspaceContext.Provider>
    )
  if (screen.kind === "loading" || (!loaded && !fontError))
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
        social={(provider) => {
          void social(provider)
        }}
        submit={(email, password) =>
          run(async () => {
            await signIn(email, password)
            return resume()
          })
        }
      />
    )
  return (
    <WorkspacePicker
      account={screen.kind === "picker" ? screen.account : undefined}
      initial={last.current}
      error={screen.kind === "error" ? screen.message : undefined}
      refresh={choose}
      logout={logout}
      open={(slug) => {
        if (screen.kind !== "picker") return
        void run(async () => {
          const data = await loadWorkspace(slug)
          last.current = slug
          await rememberWorkspace(screen.account.email, slug)
          return { kind: "ready", data }
        })
      }}
    />
  )
}
