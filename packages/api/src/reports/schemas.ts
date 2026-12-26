import { z } from "zod"
import { monthStartOf, weekStartOf } from "../payroll/periods"
import { idSchema } from "../shared/schemas"

export const reportSections = [
  { key: "lines", label: "Budget vs spent by line" },
  { key: "expenses", label: "Expenses" },
  { key: "payments", label: "Payments" },
  { key: "payroll", label: "Payroll" },
  { key: "payslips", label: "Individual payslips" },
] as const
export type ReportSection = (typeof reportSections)[number]["key"]

/** Payslips add a page per worker, so they are left for the user to ask for. */
export const defaultReportSections: ReportSection[] = [
  "lines",
  "expenses",
  "payments",
  "payroll",
]

export const reportPeriods = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom" },
] as const
export type ReportPeriod = (typeof reportPeriods)[number]["key"]

/** No `from` means everything recorded up to `to`. */
export type ReportRange = { from: string | null; to: string }

export function reportRange(
  period: Exclude<ReportPeriod, "custom">,
  today: string
): ReportRange {
  return {
    from:
      period === "week"
        ? weekStartOf(today)
        : period === "month"
          ? monthStartOf(today)
          : null,
    to: today,
  }
}

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** "1 Dec 2026 – 26 Dec 2026" or "All time to 26 Dec 2026". */
export function reportRangeLabel({ from, to }: ReportRange) {
  const end = day.format(new Date(to))
  return from ? `${day.format(new Date(from))} – ${end}` : `All time to ${end}`
}

export const projectReportInputSchema = z
  .object({
    projectId: idSchema,
    from: z.iso.date().nullable(),
    to: z.iso.date(),
    sections: z.array(z.enum(reportSections.map((s) => s.key))).min(1),
  })
  .refine((v) => !v.from || v.from <= v.to, {
    message: "The period ends before it starts.",
  })
export type ProjectReportInput = z.infer<typeof projectReportInputSchema>

/** The query both report routes read, so web and mobile ask the same way. */
export const reportQuery = (input: ProjectReportInput) =>
  new URLSearchParams({
    project: input.projectId,
    ...(input.from ? { from: input.from } : {}),
    to: input.to,
    sections: input.sections.join(","),
  })

/** Reads `reportQuery` back; the use case validates what it finds. */
export const readReportQuery = (query: URLSearchParams) => ({
  projectId: query.get("project"),
  from: query.get("from"),
  to: query.get("to"),
  sections: (query.get("sections") ?? "").split(",").filter(Boolean),
})
