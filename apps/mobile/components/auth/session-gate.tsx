import type { MobileWorkspaces } from "@workspace/api/schemas"
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { ActivityIndicator, AppState, View } from "react-native"
import { colors } from "@/components/shared/ui"
import {
  AccessError,
  deleteAccount,
  LockedError,
  listWorkspaces,
  loadWorkspace,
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
import {
  cachedWorkspace,
  type Load,
  latestWins,
  launch,
  type OpenWorkspace,
  openWorkspace,
  resumeAccount,
  startLoad,
  startWorkspace,
} from "@/core/workspace/load"
import { Locked } from "./locked"
import { Login } from "./login"
import { WorkspacePicker } from "./workspace-picker"

type Screen =
  | { kind: "loading" }
  | { kind: "login"; message: string }
  | { kind: "picker"; account: MobileWorkspaces }
  | OpenWorkspace
  | { kind: "locked"; slug: string }
  | { kind: "error"; message: string }

const staleAfter = 45_000

function failure(error: unknown): Screen {
  if (error instanceof SessionError)
    return { kind: "login", message: error.message }
  if (error instanceof LockedError) return { kind: "locked", slug: error.slug }
  return {
    kind: "error",
    message:
      error instanceof AccessError
        ? error.message
        : "Couldn’t load Zimba. Check your connection and try again.",
  }
}

function createVisit(slug: string) {
  return { slug, settle: latestWins<OpenWorkspace["data"]>() }
}

export function SessionGate({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>({ kind: "loading" })
  const last = useRef<string | undefined>(undefined)
  const busy = useRef(false)
  /** The open workspace. Responses that belong to an earlier visit are ignored. */
  const visit = useRef<ReturnType<typeof createVisit> | null>(null)
  const loadedAt = useRef(0)
  const [lastProject, selectProject] = useState("")

  const show = useCallback((next: Screen) => {
    if (next.kind === "ready") {
      last.current = next.data.slug
      visit.current = createVisit(next.data.slug)
      loadedAt.current = Date.now()
    } else visit.current = null
    setScreen(next)
  }, [])
  /** Leaves the current screen for the one `action` resolves. */
  const run = useCallback(
    async (action: () => Promise<Screen>) => {
      if (busy.current) return
      busy.current = true
      show({ kind: "loading" })
      try {
        show(await action())
      } catch (error) {
        show(failure(error))
      } finally {
        busy.current = false
      }
    },
    [show]
  )
  /** Updates the open workspace in place once `loads` arrive. */
  const update = useCallback(
    async (
      loads: {
        workspace: Load<OpenWorkspace["data"]>
        payroll?: OpenWorkspace["payrollLoad"]
      },
      background: boolean
    ) => {
      const current = visit.current
      if (!current) return
      loadedAt.current = Date.now()
      await current.settle(
        loads.workspace,
        (data) => {
          if (visit.current !== current) return
          loadedAt.current = Date.now()
          setScreen((prev) =>
            prev.kind === "ready"
              ? {
                  kind: "ready",
                  data,
                  payrollLoad: loads.payroll ?? prev.payrollLoad,
                }
              : prev
          )
        },
        (error) => {
          if (visit.current !== current) return
          loadedAt.current = 0
          if (error instanceof SessionError || error instanceof LockedError)
            show(failure(error))
          else if (error instanceof AccessError) void run(resumeAccount)
          else if (!background) show(failure(error))
        }
      )
    },
    [run, show]
  )
  const reload = useCallback(
    async (background: boolean) => {
      if (visit.current)
        await update(startWorkspace(visit.current.slug), background)
    },
    [update]
  )
  const refresh = useCallback(() => void reload(true), [reload])
  const afterSave = useCallback(async () => {
    if (visit.current)
      await update(
        { workspace: startLoad(loadWorkspace(visit.current.slug)) },
        false
      )
  }, [update])
  const choose = useCallback(
    () =>
      run(async () => ({ kind: "picker", account: await listWorkspaces() })),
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
        return resumeAccount()
      })
    },
    [run]
  )
  const open = useCallback(
    (slug: string) => run(() => openWorkspace(slug)),
    [run]
  )
  const expire = useCallback(
    (error: SessionError) => show(failure(error)),
    [show]
  )
  const logout = useCallback(
    () =>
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
      }),
    [run]
  )
  const removeAccount = useCallback(async () => {
    await deleteAccount()
    show({ kind: "login", message: "Your account has been deleted." })
  }, [show])
  useEffect(() => {
    const start = async () => {
      const cached = await cachedWorkspace().catch(() => null)
      if (!cached) return run(launch)
      const loads = startWorkspace(cached.slug)
      show({ kind: "ready", data: cached, payrollLoad: loads.payroll })
      await update(loads, true)
    }
    void start()
  }, [run, show, update])

  const ready = screen.kind === "ready" ? screen : null
  const grantExpiresAt = ready?.data.grantExpiresAt
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - loadedAt.current >= staleAfter)
        void reload(true)
    })
    return () => subscription.remove()
  }, [reload])
  useEffect(() => {
    if (!grantExpiresAt) return
    const timer = setTimeout(
      choose,
      Math.max(0, Math.min(2147483647, Date.parse(grantExpiresAt) - Date.now()))
    )
    return () => clearTimeout(timer)
  }, [grantExpiresAt, choose])

  const value = useMemo(
    () =>
      ready && {
        data: ready.data,
        payrollLoad: ready.payrollLoad,
        lastProject,
        selectProject,
        switchWorkspace: choose,
        refresh,
        afterSave,
        logout,
        deleteAccount: removeAccount,
      },
    [ready, lastProject, choose, refresh, afterSave, logout, removeAccount]
  )
  if (value)
    return (
      <WorkspaceContext.Provider key={value.data.slug} value={value}>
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
        social={(provider) => {
          void social(provider)
        }}
        submit={(email, password) =>
          run(async () => {
            await signIn(email, password)
            return resumeAccount()
          })
        }
      />
    )
  if (screen.kind === "locked")
    return (
      <Locked
        key={screen.slug}
        slug={screen.slug}
        open={open}
        choose={choose}
        logout={logout}
        expire={expire}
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
          const opened = await openWorkspace(slug)
          await rememberWorkspace(screen.account.email, slug)
          return opened
        })
      }}
    />
  )
}
