import { beforeEach, describe, expect, it, vi } from "vitest"

const { env, runDailyBilling } = vi.hoisted(() => ({
  env: { CRON_SECRET: undefined as string | undefined },
  runDailyBilling: vi.fn(),
}))
vi.mock("@/core/shared/env", () => ({ env }))
vi.mock("@/core/billing/notices", () => ({ runDailyBilling }))

import { GET } from "@/app/api/cron/billing/route"

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/cron/billing", {
      headers: authorization ? { authorization } : {},
    })
  )

describe("daily billing cron", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    env.CRON_SECRET = "a-long-enough-secret"
    runDailyBilling.mockResolvedValue({
      invoices: 1,
      failedOrganizations: 0,
      emailsSent: 1,
      emailsFailed: 0,
    })
  })

  it("runs for the scheduler", async () => {
    const response = await call("Bearer a-long-enough-secret")
    expect(response.status).toBe(200)
  })

  it("refuses everyone else, even when no secret is configured", async () => {
    expect((await call()).status).toBe(401)
    expect((await call("Bearer wrong")).status).toBe(401)
    env.CRON_SECRET = undefined
    expect((await call("Bearer undefined")).status).toBe(401)
    expect(runDailyBilling).not.toHaveBeenCalled()
  })

  it("reports a run that left an organization unbilled", async () => {
    runDailyBilling.mockResolvedValue({
      invoices: 0,
      failedOrganizations: 1,
      emailsSent: 0,
      emailsFailed: 0,
    })
    expect((await call("Bearer a-long-enough-secret")).status).toBe(500)
  })
})
