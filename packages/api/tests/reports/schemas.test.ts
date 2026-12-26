import { expect, it } from "vitest"
import {
  type ProjectReportInput,
  projectReportInputSchema,
  readReportQuery,
  reportQuery,
  reportRange,
  reportRangeLabel,
} from "../../src/reports/schemas"

const input: ProjectReportInput = {
  projectId: "7d9f0e52-6a3b-4f0c-9b1e-0d1a2b3c4d5e",
  from: "2026-12-01",
  to: "2026-12-26",
  sections: ["lines", "payslips"],
}

it("turns period presets into dates", () => {
  expect(reportRange("week", "2026-12-26").from).toBe("2026-12-21")
  expect(reportRange("month", "2026-12-26").from).toBe("2026-12-01")
  expect(reportRange("all", "2026-12-26")).toEqual({
    from: null,
    to: "2026-12-26",
  })
  expect(reportRangeLabel(input)).toBe("1 Dec 2026 – 26 Dec 2026")
})

it("reads back the query it writes", () => {
  for (const from of [input.from, null])
    expect(
      projectReportInputSchema.parse(
        readReportQuery(reportQuery({ ...input, from }))
      )
    ).toEqual({ ...input, from })
})

it("refuses a period that ends before it starts or has no sections", () => {
  const ok = (over: object) =>
    projectReportInputSchema.safeParse({ ...input, ...over }).success
  expect(ok({ from: "2026-12-27" })).toBe(false)
  expect(ok({ sections: [] })).toBe(false)
})
