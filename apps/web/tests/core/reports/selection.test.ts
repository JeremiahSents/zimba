import { describe, expect, it } from "vitest"
import { reportSelection } from "@/core/reports/selection"

const first = "7d9f0e52-6a3b-4f0c-9b1e-0d1a2b3c4d5e"
const second = "1c9f0e52-6a3b-4f0c-9b1e-0d1a2b3c4d5e"
const projects = [{ id: first }, { id: second }]
const today = "2026-12-26"
const select = (search: Parameters<typeof reportSelection>[0]) =>
  reportSelection(search, projects, today)

describe("reportSelection", () => {
  it("starts on the first project, this month", () => {
    expect(select({})).toEqual({
      projectId: first,
      period: "month",
      from: "2026-12-01",
      to: today,
    })
    expect(reportSelection({}, [], today)).toBeNull()
  })

  it("follows the project and period in the URL", () => {
    expect(select({ project: second, period: "all" })).toEqual({
      projectId: second,
      period: "all",
      from: null,
      to: today,
    })
    expect(
      select({ period: "custom", from: "2026-10-01", to: "2026-10-31" })
    ).toMatchObject({ period: "custom", from: "2026-10-01", to: "2026-10-31" })
  })

  it("ignores another workspace's project and dates that make no sense", () => {
    expect(select({ project: "someone-elses" })?.projectId).toBe(first)
    expect(
      select({ period: "custom", from: "2026-10-31", to: "2026-10-01" })?.period
    ).toBe("month")
    expect(select({ period: "custom", from: "x", to: today })?.period).toBe(
      "month"
    )
  })
})
