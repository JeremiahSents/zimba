import { betterAuth } from "better-auth"
import { memoryAdapter } from "better-auth/adapters/memory"
import { describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/mobile/workspaces/route"
import { mobileBearer } from "@/core/auth/mobile-bearer"

const backend = vi.hoisted(() => ({
  isAccountDeactivatedUseCase: vi.fn(async () => false),
  listUserWorkspacesUseCase: vi.fn(async () => ({
    workspaces: [
      {
        slug: "site",
        organizationName: "Site",
        role: "owner",
        viaGrant: false,
        organizationId: "private",
      },
    ],
  })),
  resolveWorkspace: vi.fn(),
  readMobileWorkspaceUseCase: vi.fn(),
  ApplicationError: class extends Error {
    code = "NOT_FOUND"
  },
}))
vi.mock("@workspace/api", () => backend)
vi.mock("@/core/auth/auth", () => ({
  auth: {
    api: {
      getSession: (options: { headers: Headers }) =>
        auth.api.getSession(options),
    },
  },
}))
const baseURL = "https://test.example.com"
const auth = betterAuth({
  baseURL,
  secret: "local-test-secret-only-32-characters-long",
  database: memoryAdapter({
    user: [],
    session: [],
    account: [],
    verification: [],
  }),
  emailAndPassword: { enabled: true },
  plugins: [mobileBearer],
})
function request(token: string, path = "") {
  return GET(
    new Request(`${baseURL}/api/mobile/workspaces${path}`, {
      headers: {
        authorization: `Bearer ${token}`,
        "x-workspace-slug": "wrong",
      },
    })
  )
}
describe("mobile workspace API", () => {
  it("rejects missing credentials and unsigned tokens", async () => {
    expect((await GET(new Request(baseURL))).status).toBe(401)
    expect((await request("unsigned")).status).toBe(401)
  })
  it("checks membership for the requested slug and revokes the signed session on logout", async () => {
    const credentials = {
      email: "mobile@example.com",
      password: "test-only-password",
    }
    const browser = await auth.api.signUpEmail({
      body: { ...credentials, name: "Test" },
      returnHeaders: true,
    })
    expect(browser.headers.has("set-auth-token")).toBe(false)
    const login = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-zimba-client": "mobile",
        },
        body: JSON.stringify(credentials),
      })
    )
    const token = login.headers.get("set-auth-token")
    if (!token) throw new Error("Missing mobile session")
    const list = await request(token)
    expect(list.status).toBe(200)
    expect(list.headers.get("cache-control")).toContain("no-store")
    expect((await list.json()).workspaces[0]).not.toHaveProperty(
      "organizationId"
    )
    backend.isAccountDeactivatedUseCase.mockResolvedValueOnce(true)
    expect((await request(token, "?slug=site")).status).toBe(401)
    backend.resolveWorkspace.mockRejectedValueOnce(
      new backend.ApplicationError()
    )
    expect((await request(token, "?slug=other")).status).toBe(403)
    expect(backend.readMobileWorkspaceUseCase).not.toHaveBeenCalled()
    const ctx = { organizationId: "private", slug: "site", role: "owner" }
    backend.resolveWorkspace.mockResolvedValueOnce(ctx)
    backend.readMobileWorkspaceUseCase.mockResolvedValueOnce({ slug: "site" })
    expect((await request(token, "?slug=site")).status).toBe(200)
    expect(backend.resolveWorkspace).toHaveBeenCalledWith(
      expect.any(String),
      "site"
    )
    expect(backend.readMobileWorkspaceUseCase).toHaveBeenCalledWith(ctx)
    const logout = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: "{}",
      })
    )
    expect(logout.ok).toBe(true)
    expect((await request(token)).status).toBe(401)
  })
  it("emits bearer tokens for mobile social sign-in only when x-zimba-client is mobile", () => {
    const [afterHook] = mobileBearer.hooks.after
    if (!afterHook) throw new Error("Missing bearer after hook")
    const makeCtx = (path: string, client?: string) =>
      ({
        path,
        headers: new Headers(client ? { "x-zimba-client": client } : {}),
      }) as Parameters<typeof afterHook.matcher>[0]
    expect(afterHook.matcher(makeCtx("/sign-in/social", "mobile"))).toBe(true)
    expect(afterHook.matcher(makeCtx("/sign-in/email", "mobile"))).toBe(true)
    expect(afterHook.matcher(makeCtx("/sign-in/social"))).toBe(false)
    expect(afterHook.matcher(makeCtx("/get-session", "mobile"))).toBe(false)
  })
})
