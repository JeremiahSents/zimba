import {
  mobileWorkspaceSchema,
  mobileWorkspacesSchema,
} from "@workspace/api/schemas"
import * as SecureStore from "expo-secure-store"

export const origin = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://app.zimba.digital"
).replace(/\/$/, "")
const key = `zimba.session.${origin.replace(/[^a-zA-Z0-9]/g, "_")}`

export class SessionError extends Error {}
export class AccessError extends Error {}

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
  const token = response.headers.get("set-auth-token")
  if (!token)
    throw new SessionError("This server does not support mobile sign-in yet.")
  await SecureStore.setItemAsync(key, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  })
}

export async function signOut() {
  const token = await SecureStore.getItemAsync(key)
  await SecureStore.deleteItemAsync(key)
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

async function read(path: string) {
  const token = await SecureStore.getItemAsync(key)
  if (!token) throw new SessionError("")
  const response = await request(`/api/mobile/workspaces${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (response.status === 401) {
    await SecureStore.deleteItemAsync(key)
    throw new SessionError("Your session ended. Sign in again.")
  }
  if (response.status === 403)
    throw new AccessError("You no longer have access to this workspace.")
  if (!response.ok) throw new Error()
  return response.json()
}
export async function listWorkspaces() {
  return mobileWorkspacesSchema.parse(await read(""))
}
export async function loadWorkspace(slug: string) {
  const result = mobileWorkspaceSchema.parse(
    await read(`?slug=${encodeURIComponent(slug)}`)
  )
  if (result.slug !== slug) throw new AccessError("Workspace unavailable.")
  return result
}
