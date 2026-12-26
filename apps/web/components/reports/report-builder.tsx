"use client"

import { Download01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  defaultReportSections,
  type ReportSection,
  reportPeriods,
  reportQuery,
  reportSections,
} from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { usePathname, useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Picker } from "@/components/shared/picker"
import type { ReportSelection } from "@/core/reports/selection"
import { downloadPdf } from "@/lib/download-pdf"

/** Picks the project, period and sections. Project and period live in the URL. */
export function ReportBuilder({
  slug,
  today,
  projects,
  selection,
}: {
  slug: string
  today: string
  projects: { id: string; name: string }[]
  selection: ReportSelection
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [loading, startTransition] = useTransition()
  const [sections, setSections] = useState<ReportSection[]>(
    defaultReportSections
  )
  const [downloading, setDownloading] = useState(false)
  const { projectId, period, to } = selection
  // "All time" has no start, so switching to custom begins at this month.
  const from = selection.from ?? `${today.slice(0, 8)}01`
  const project = projects.find((p) => p.id === projectId)

  function choose(change: Partial<ReportSelection>) {
    const next = { ...selection, from, ...change }
    const query = new URLSearchParams({
      project: next.projectId,
      period: next.period,
    })
    if (next.period === "custom" && next.from) {
      query.set("from", next.from)
      query.set("to", next.to)
    }
    startTransition(() =>
      router.replace(`${pathname}?${query}`, { scroll: false })
    )
  }

  async function download() {
    setDownloading(true)
    const query = reportQuery({
      projectId,
      from: selection.from,
      to,
      sections,
    })
    await downloadPdf(
      `/api/workspaces/${slug}/reports/pdf?${query}`,
      `${project?.name ?? "Project"}-report-${selection.from ?? "all"}-to-${to}`
    )
    setDownloading(false)
  }

  return (
    <div className="flex flex-col gap-5 p-5">
      <div>
        <h2 className="font-heading font-semibold text-lg">Create a report</h2>
        <p className="text-muted-foreground text-sm">
          Choose a project and period, then download the PDF for your client or
          accountant.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="report-project">Project</Label>
          <Picker
            id="report-project"
            value={projectId}
            onChange={(id) => choose({ projectId: id })}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="report-period">Period</Label>
          <Picker
            id="report-period"
            value={period}
            onChange={(key) =>
              choose({ period: key as ReportSelection["period"] })
            }
            options={reportPeriods.map((p) => ({
              value: p.key,
              label: p.label,
            }))}
          />
        </div>
        {period === "custom" && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-from">From</Label>
              <Input
                id="report-from"
                type="date"
                max={to}
                value={from}
                onChange={(e) =>
                  e.target.value && choose({ from: e.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-to">To</Label>
              <Input
                id="report-to"
                type="date"
                min={from}
                value={to}
                onChange={(e) =>
                  e.target.value && choose({ to: e.target.value })
                }
              />
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <fieldset>
          <legend className="mb-2 font-medium text-sm">
            Include in the PDF
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {reportSections.map(({ key, label }) => (
              <label
                key={key}
                className="flex min-h-6 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={sections.includes(key)}
                  onChange={(e) =>
                    setSections((current) =>
                      e.target.checked
                        ? [...current, key]
                        : current.filter((s) => s !== key)
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Button
          type="button"
          onClick={download}
          disabled={loading || downloading || !sections.length}
        >
          <HugeiconsIcon icon={Download01Icon} strokeWidth={1.8} />
          {downloading ? "Creating…" : "Download PDF"}
        </Button>
      </div>
    </div>
  )
}
