import {
  type MobileBilling,
  type MobileExpenseChange,
  type MobilePayroll,
  type MobilePayrollChange,
  type MobileProjectChange,
  type MobileWorkspace,
  type MobileWorkspaces,
  mobileBillingSchema,
  mobileExpenseChangeSchema,
  mobilePayrollChangeSchema,
  mobilePayrollSchema,
  mobileWorkspaceSchema,
  mobileWorkspacesSchema,
  type ProjectReportInput,
  reportQuery,
} from "@workspace/api/schemas"
import * as SecureStore from "expo-secure-store"
import { snapshotStore } from "@/core/workspace/snapshot"
import type { SocialIdentity } from "./social"

export const origin = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://app.zimba.digital"
).replace(/\/$/, "")
const key = `zimba.session.${origin.replace(/[^a-zA-Z0-9]/g, "_")}`
const preferenceKey = `${key}.workspace`
export const snapshots = snapshotStore(origin)

/**
 * The token read from SecureStore, kept in memory. Each sign-in and sign-out
 * replaces the promise, so comparing it tells whether a session is still current.
 */
let session: Promise<string | null> | undefined
function currentSession() {
  session ??= readToken()
  return session
}
async function readToken() {
  try {
    return await SecureStore.getItemAsync(key)
  } catch (error) {
    session = undefined
    throw error
  }
}
async function forgetSession() {
  session = Promise.resolve(null)
  snapshots.clear()
  await Promise.all([
    SecureStore.deleteItemAsync(key),
    SecureStore.deleteItemAsync(preferenceKey),
  ])
}
export async function hasSession() {
  return Boolean(await currentSession())
}

export async function rememberWorkspace(email: string, slug: string) {
  await SecureStore.setItemAsync(
    preferenceKey,
    JSON.stringify({ email, slug }),
    {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }
  ).catch(() => undefined)
}
async function savedWorkspace(): Promise<{
  email?: unknown
  slug?: unknown
} | null> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(preferenceKey)) ?? "null")
  } catch {
    return null
  }
}
/** The workspace last opened on this device, whoever is signed in now. */
export async function savedWorkspaceSlug() {
  const slug = (await savedWorkspace())?.slug
  return typeof slug === "string" && slug ? slug : undefined
}
export async function preferredWorkspace({
  email,
  workspaces,
}: MobileWorkspaces) {
  if (workspaces.length <= 1) return workspaces[0]?.slug
  const saved = await savedWorkspace()
  return workspaces.find((w) => saved?.email === email && w.slug === saved.slug)
    ?.slug
}

export class SessionError extends Error {}
export class AccessError extends Error {}
/** The workspace is closed to its members until the subscription is paid. */
export class LockedError extends AccessError {
  constructor(
    message: string,
    readonly slug: string
  ) {
    super(message)
  }
}

export async function requestAccess(values: Record<string, string>) {
  const response = await request("/api/mobile/applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  })
  if (response.status !== 201) {
    const result = await response.json().catch(() => null)
    throw new Error(
      [400, 409].includes(response.status) && typeof result?.error === "string"
        ? result.error
        : "Couldn’t send your request. Please try again."
    )
  }
}

async function request(path: string, init: RequestInit) {
  if (!origin.startsWith("https://") && !__DEV__)
    throw new Error("A secure server is required.")
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    return await fetch(origin + path, {
      ...init,
      credentials: "omit",
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

/** Sends a request as the signed-in user. A 401 ends the session on this device. */
async function sessionRequest(path: string, init: RequestInit = {}) {
  const current = currentSession()
  const token = await current
  if (!token) throw new SessionError("Sign in again.")
  const response = await request(path, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  })
  if (response.status === 401) {
    if (session === current) await forgetSession()
    throw new SessionError("Your session ended. Sign in again.")
  }
  return response
}

async function storeSessionToken(response: Response) {
  const token = response.headers.get("set-auth-token")
  if (!token)
    throw new SessionError("This server does not support mobile sign-in yet.")
  await SecureStore.setItemAsync(key, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  })
  snapshots.clear()
  session = Promise.resolve(token)
}

export async function signIn(email: string, password: string) {
  const response = await request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-zimba-client": "mobile" },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (body?.code === "EMAIL_NOT_VERIFIED")
      throw new SessionError(
        "Verify your email using the link in your inbox, then sign in again."
      )
    if (response.status === 429)
      throw new SessionError("Too many attempts. Please try again later.")
    if (response.status >= 500) throw new Error()
    throw new SessionError("Check your email and password and try again.")
  }
  await storeSessionToken(response)
}

export async function signInWithSocial(identity: SocialIdentity) {
  const user =
    identity.provider === "apple" &&
    (identity.firstName || identity.lastName || identity.email)
      ? {
          ...(identity.firstName || identity.lastName
            ? {
                name: {
                  ...(identity.firstName
                    ? { firstName: identity.firstName }
                    : {}),
                  ...(identity.lastName ? { lastName: identity.lastName } : {}),
                },
              }
            : {}),
          ...(identity.email ? { email: identity.email } : {}),
        }
      : undefined
  const response = await request("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-zimba-client": "mobile" },
    body: JSON.stringify({
      provider: identity.provider,
      idToken: {
        token: identity.idToken,
        ...(user ? { user } : {}),
      },
    }),
  })
  if (!response.ok) {
    if (response.status === 429)
      throw new SessionError("Too many attempts. Please try again later.")
    if (response.status >= 500) throw new Error()
    const label = identity.provider === "apple" ? "Apple" : "Google"
    throw new SessionError(
      `${label} sign-in could not be completed. Try again or sign in with email.`
    )
  }
  await storeSessionToken(response)
}

export async function signOut() {
  const token = await currentSession()
  await forgetSession()
  if (token) {
    const response = await request("/api/auth/sign-out", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    })
    if (!response.ok) throw new Error()
  }
}

/** Permanently deletes the signed-in account, then forgets it on this device. */
export async function deleteAccount() {
  const response = await sessionRequest("/api/mobile/account", {
    method: "DELETE",
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(
      response.status === 409 && typeof result?.error === "string"
        ? result.error
        : "Couldn’t delete your account. Please try again."
    )
  }
  await forgetSession()
}

async function workspaceRequest(slug?: string, change?: MobileProjectChange) {
  const query = slug ? `?slug=${encodeURIComponent(slug)}` : ""
  const response = await sessionRequest(`/api/mobile/workspaces${query}`, {
    method: change ? "POST" : "GET",
    headers: change ? { "Content-Type": "application/json" } : undefined,
    body: change ? JSON.stringify(change) : undefined,
  })
  if (response.status === 403) {
    const result = await response.json().catch(() => null)
    const message =
      typeof result?.error === "string"
        ? result.error
        : "You no longer have access to this workspace."
    throw slug && result?.locked
      ? new LockedError(message, slug)
      : new AccessError(message)
  }
  if (response.status === 400)
    throw new Error("Check the project details and budget amounts.")
  if (!response.ok) throw new Error("Couldn’t reach Zimba. Please try again.")
  return response.json()
}
export async function listWorkspaces() {
  return mobileWorkspacesSchema.parse(await workspaceRequest())
}
/** Keeps what `load` returns as a snapshot, unless the session ended meanwhile. */
async function withSnapshot<T extends MobileWorkspace | MobilePayroll>(
  slug: string,
  load: () => Promise<T>,
  save: (data: T) => void
) {
  const current = currentSession()
  try {
    const data = await load()
    if (session === current) save(data)
    return data
  } catch (error) {
    if (error instanceof AccessError && session === current)
      snapshots.drop(slug)
    throw error
  }
}
export function loadWorkspace(slug: string): Promise<MobileWorkspace> {
  return withSnapshot(
    slug,
    async () => {
      const result = mobileWorkspaceSchema.parse(await workspaceRequest(slug))
      if (result.slug !== slug) throw new AccessError("Workspace unavailable.")
      return result
    },
    (data) => snapshots.write("workspace", slug, data)
  )
}
export async function saveProject(slug: string, change: MobileProjectChange) {
  const result = await workspaceRequest(slug, change)
  if (typeof result?.projectId !== "string")
    throw new Error("Could not confirm the save.")
  return result.projectId as string
}
/** Adds a budget line to a project and returns its id, ready to select. */
export async function createBudgetLine(
  slug: string,
  projectId: string,
  line: { name: string; budget: number }
) {
  const result = await workspaceRequest(slug, {
    action: "addLine",
    projectId,
    line,
  })
  if (typeof result?.lineId !== "string")
    throw new Error("Could not confirm the save.")
  return result.lineId as string
}

export async function expenseRequest(
  slug: string,
  input: MobileExpenseChange | FormData | { pdf: string; voucher: boolean }
) {
  const path = `/api/mobile/expenses?slug=${encodeURIComponent(slug)}`
  let response: Response
  if ("pdf" in input) {
    response = await sessionRequest(
      path +
        "&id=" +
        encodeURIComponent(input.pdf) +
        "&type=" +
        (input.voucher ? "voucher" : "receipt")
    )
  } else if (input instanceof FormData) {
    response = await sessionRequest(path, { method: "POST", body: input })
  } else {
    const result = mobileExpenseChangeSchema.safeParse(input)
    if (!result.success)
      throw new Error(
        "Check all amounts and dates. Use YYYY-MM-DD and a due date on or after the expense."
      )
    response = await sessionRequest(path, {
      headers: { "Content-Type": "application/json" },
      method: "POST",
      body: JSON.stringify(result.data),
    })
  }
  if (response.status === 403) {
    const result = await response.json().catch(() => null)
    throw new AccessError(
      typeof result?.error === "string"
        ? result.error
        : "You no longer have access to this record."
    )
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(
      response.status === 400 && result?.error
        ? result.error
        : "Couldn’t confirm the request. Refresh before trying again."
    )
  }
  return response
}
export async function saveExpenseChange(
  slug: string,
  input: MobileExpenseChange | FormData
): Promise<string> {
  const result = await (await expenseRequest(slug, input)).json()
  if (typeof result?.id !== "string")
    throw new Error("Couldn’t confirm the save.")
  return result.id
}

/** JSON call to a workspace route, mapping the server's errors to messages. */
async function workspaceJson(path: string, body?: unknown) {
  const response = await sessionRequest(path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (response.status === 403)
    throw new AccessError(
      typeof result?.error === "string"
        ? result.error
        : "You don’t have permission to do that."
    )
  if (!response.ok)
    throw new Error(
      response.status === 400 && typeof result?.error === "string"
        ? result.error
        : "Couldn’t reach Zimba. Please try again."
    )
  return result
}

export function loadPayroll(slug: string): Promise<MobilePayroll> {
  return withSnapshot(
    slug,
    async () =>
      mobilePayrollSchema.parse(
        await workspaceJson(
          `/api/mobile/payroll?slug=${encodeURIComponent(slug)}`
        )
      ),
    (data) => snapshots.write("payroll", slug, data)
  )
}

export async function savePayroll(slug: string, change: MobilePayrollChange) {
  const parsed = mobilePayrollChangeSchema.safeParse(change)
  if (!parsed.success) throw new Error("Check the details and amounts.")
  const result = await workspaceJson(
    `/api/mobile/payroll?slug=${encodeURIComponent(slug)}`,
    parsed.data
  )
  if (typeof result?.id !== "string")
    throw new Error("Couldn’t confirm the save.")
  return result.id as string
}

export async function inviteMember(
  slug: string,
  input: { email: string; role: string }
) {
  await workspaceJson(
    `/api/mobile/team?slug=${encodeURIComponent(slug)}`,
    input
  )
}

async function downloadPdf(path: string, failure: string) {
  const response = await sessionRequest(path)
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(typeof result?.error === "string" ? result.error : failure)
  }
  return response.arrayBuffer()
}

export function downloadReport(slug: string, input: ProjectReportInput) {
  return downloadPdf(
    `/api/mobile/report?slug=${encodeURIComponent(slug)}&${reportQuery(input)}`,
    "Couldn’t create the report. Please try again."
  )
}

/** The group sheet for a pay run, or one worker's payslip. */
export function downloadPayrollPdf(
  slug: string,
  payRunId: string,
  workerId?: string
) {
  const query = new URLSearchParams({
    slug,
    payRunId,
    ...(workerId ? { workerId } : {}),
  })
  return downloadPdf(
    `/api/mobile/payroll/pdf?${query}`,
    "Couldn’t create the PDF. Please try again."
  )
}

/** What a locked workspace owes. Asking also checks on a waiting payment. */
export async function loadBilling(slug: string): Promise<MobileBilling> {
  return mobileBillingSchema.parse(await workspaceJson(billingPath(slug)))
}
/** Sends a mobile money prompt to `phone` for the oldest unpaid bill. */
export async function payBill(
  slug: string,
  phone: string
): Promise<MobileBilling> {
  return mobileBillingSchema.parse(
    await workspaceJson(billingPath(slug), { phone })
  )
}
const billingPath = (slug: string) =>
  `/api/mobile/billing?slug=${encodeURIComponent(slug)}`
