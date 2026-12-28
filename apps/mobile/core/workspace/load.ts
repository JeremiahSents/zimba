import type { MobilePayroll, MobileWorkspace } from "@workspace/api/schemas"
import {
  AccessError,
  hasSession,
  LockedError,
  listWorkspaces,
  loadPayroll,
  loadWorkspace,
  preferredWorkspace,
  rememberWorkspace,
  savedWorkspaceSlug,
  snapshots,
} from "@/core/auth/client"

/** A request numbered by when it started. */
export type Load<T> = { order: number; result: Promise<T> }

let started = 0
export function startLoad<T>(result: Promise<T>): Load<T> {
  // Not every load is followed to its end, and an abandoned one may still fail.
  result.catch(() => undefined)
  started += 1
  return { order: started, result }
}

/**
 * Follows loads so that an older one never replaces the outcome of a newer one,
 * be it data or an error. A load that fails while a newer one is pending
 * resolves with the newer one.
 */
export function latestWins<T>() {
  let newest = { order: 0, done: Promise.resolve() }
  let settled = 0
  return (
    load: Load<T>,
    onData: (data: T) => void,
    onError: (error: unknown) => void
  ) => {
    const follow = async () => {
      try {
        const data = await load.result
        if (load.order < settled) return
        settled = load.order
        onData(data)
      } catch (error) {
        if (load.order < newest.order) return newest.done
        settled = load.order
        onError(error)
      }
    }
    const done = follow()
    if (load.order >= newest.order) newest = { order: load.order, done }
    return done
  }
}

export type WorkspaceLoads = {
  workspace: Load<MobileWorkspace>
  payroll: Load<MobilePayroll>
}
export function startWorkspace(slug: string): WorkspaceLoads {
  return {
    workspace: startLoad(loadWorkspace(slug)),
    payroll: startLoad(loadPayroll(slug)),
  }
}

export type OpenWorkspace = {
  kind: "ready"
  data: MobileWorkspace
  payrollLoad: Load<MobilePayroll>
}
export async function openWorkspace(slug: string): Promise<OpenWorkspace> {
  const { workspace, payroll } = startWorkspace(slug)
  return { kind: "ready", data: await workspace.result, payrollLoad: payroll }
}

/** Opens the account's sole or remembered workspace, or lists them to choose from. */
export async function resumeAccount() {
  const account = await listWorkspaces()
  const slug = await preferredWorkspace(account)
  if (!slug) return { kind: "picker" as const, account }
  const opened = await openWorkspace(slug)
  await rememberWorkspace(account.email, slug)
  return opened
}

/** The saved workspace as last seen on this device, while access to it still holds. */
export async function cachedWorkspace() {
  const [signedIn, slug] = await Promise.all([
    hasSession(),
    savedWorkspaceSlug(),
  ])
  if (!signedIn || !slug) return null
  const data = snapshots.read("workspace", slug)
  if (data?.grantExpiresAt && Date.parse(data.grantExpiresAt) <= Date.now())
    return null
  return data
}

/** Opens the app without a usable snapshot. */
export async function launch() {
  if (!(await hasSession())) return { kind: "login" as const, message: "" }
  const slug = await savedWorkspaceSlug()
  if (!slug) return resumeAccount()
  try {
    return await openWorkspace(slug)
  } catch (error) {
    if (error instanceof AccessError && !(error instanceof LockedError))
      return resumeAccount()
    throw error
  }
}
