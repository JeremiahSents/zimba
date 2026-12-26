import { expect, it } from "vitest"
import { monthWeeks } from "@/lib/calendar"

it("lays a month out in weeks from Monday, blank outside the month", () => {
  const weeks = monthWeeks("2026-12-24")
  expect(weeks).toHaveLength(5)
  expect(weeks[0]?.slice(0, 2)).toEqual([null, "2026-12-01"])
  expect(weeks[4]).toEqual([
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    null,
    null,
    null,
  ])
})

it("fits a February that starts on a Monday in four weeks", () => {
  const weeks = monthWeeks("2027-02-14")
  expect(weeks).toHaveLength(4)
  expect(weeks.flat().every(Boolean)).toBe(true)
})
