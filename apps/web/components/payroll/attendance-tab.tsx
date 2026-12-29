"use client"

import {
  addDays,
  earned,
  isDayPaid,
  paidLinesOf,
  rateLabel,
  weekStartOf,
} from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { EmptyState } from "@workspace/ui/components/empty-state"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"
import { useState } from "react"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { WeekStrip } from "@/components/payroll/week-strip"
import { Picker } from "@/components/shared/picker"
import { formatMoney, formatShortDate, formatTitleCase } from "@/lib/format"

const marks = [
  { halfDays: 2, label: "Full" },
  { halfDays: 1, label: "Half" },
  { halfDays: 0, label: "Off" },
]
const keyOf = (date: string, workerId: string) => `${date}:${workerId}`

export function AttendanceTab() {
  const { payroll, projects, today, canEdit } = usePayroll()
  const { pending, send } = usePayrollChange()
  const active = projects.filter((p) => p.status === "active")
  const [chosen, setChosen] = useState("")
  const [date, setDate] = useState(today)
  // Marks not saved yet, kept while moving between days and projects.
  const [edits, setEdits] = useState<Record<string, number>>({})
  const projectId = chosen || active[0]?.id
  const crew = payroll.workers.filter(
    (w) => !w.archived && w.projectId === projectId && w.startDate <= date
  )
  const paid = paidLinesOf(payroll.payRuns)
  const saved = new Map(
    payroll.attendance.map((a) => [keyOf(a.date, a.workerId), a.halfDays])
  )
  const isUnsaved = (day: string, workerId: string) => {
    const edit = edits[keyOf(day, workerId)]
    return edit !== undefined && edit !== saved.get(keyOf(day, workerId))
  }
  const rows = crew.map((worker) => {
    const key = keyOf(date, worker.id)
    const locked = isDayPaid(worker, date, paid)
    const unsaved = !locked && isUnsaved(date, worker.id)
    return {
      worker,
      locked,
      unsaved,
      mark: unsaved ? edits[key] : saved.get(key),
    }
  })
  const unsaved = rows.filter((r) => r.unsaved)
  const wages = rows.reduce((sum, r) => sum + earned(r.worker, r.mark ?? 0), 0)
  const week = weekStartOf(date)

  function set(workerIds: string[], halfDays: number) {
    setEdits((current) => ({
      ...current,
      ...Object.fromEntries(workerIds.map((id) => [keyOf(date, id), halfDays])),
    }))
  }
  function save() {
    send(
      {
        action: "attendance",
        date,
        entries: unsaved.map((r) => ({
          workerId: r.worker.id,
          halfDays: r.mark ?? 0,
        })),
      },
      { success: `Days saved for ${formatShortDate(date)}` }
    )
  }

  if (!projectId)
    return (
      <EmptyState
        className="md:m-3"
        title="No active projects"
        description="Create a project, then add its crew to log the days they work."
      />
    )
  return (
    <div className="grid gap-4 md:gap-0">
      <div className="grid gap-4 md:p-3">
        <div className="flex flex-wrap items-center gap-3">
          <Picker
            label="Project"
            className="w-56"
            value={projectId}
            options={active.map((p) => ({
              value: p.id,
              label: formatTitleCase(p.name),
            }))}
            onChange={setChosen}
          />
          <Input
            type="date"
            aria-label="Day"
            className="w-44"
            value={date}
            min={payroll.since}
            max={today}
            onChange={(e) => {
              const next = e.target.value
              if (next >= payroll.since && next <= today) setDate(next)
            }}
          />
        </div>
        <WeekStrip
          date={date}
          min={payroll.since}
          max={today}
          onChange={setDate}
          state={(day) =>
            crew.some((w) => isUnsaved(day, w.id))
              ? "unsaved"
              : crew.some((w) => saved.has(keyOf(day, w.id)))
                ? "saved"
                : "empty"
          }
          onWeek={(weeks) => {
            const next = addDays(week, weeks * 7)
            setDate(next < payroll.since ? payroll.since : next)
          }}
        />
      </div>
      {rows.length ? (
        <div className="overflow-hidden max-md:rounded-xl max-md:border max-md:bg-card md:border-t">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <div>
              <p className="font-heading font-medium tabular-nums">
                {formatMoney(wages)}
              </p>
              <p className="text-muted-foreground text-xs">
                Wages for {formatShortDate(date)}
              </p>
            </div>
            {canEdit ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={rows.every((r) => r.locked)}
                  onClick={() =>
                    set(
                      rows.filter((r) => !r.locked).map((r) => r.worker.id),
                      2
                    )
                  }
                >
                  Mark all full
                </Button>
                <Button disabled={pending || !unsaved.length} onClick={save}>
                  {pending
                    ? "Saving…"
                    : unsaved.length
                      ? `Save ${unsaved.length} ${unsaved.length === 1 ? "change" : "changes"}`
                      : "Saved"}
                </Button>
              </div>
            ) : null}
          </div>
          {rows.map(({ worker, locked, unsaved: dirty, mark }) => (
            <div
              key={worker.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b p-4 last:border-0"
            >
              <div className="min-w-40">
                <p className="font-medium">{worker.name}</p>
                <p className="text-muted-foreground text-xs">
                  {worker.trade} · {rateLabel(worker)}
                </p>
                {locked ? (
                  <p className="mt-1 text-muted-foreground text-xs">
                    Already paid for this day, so it can't change.
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground text-xs tabular-nums">
                  {formatMoney(earned(worker, mark ?? 0))}
                </span>
                <Badge
                  variant={
                    locked
                      ? "secondary"
                      : dirty
                        ? "warning"
                        : mark === undefined
                          ? "outline"
                          : "success"
                  }
                >
                  {locked
                    ? "Paid"
                    : dirty
                      ? "Unsaved"
                      : mark === undefined
                        ? "Not logged"
                        : "Saved"}
                </Badge>
                <fieldset
                  className="flex rounded-full bg-muted p-1"
                  disabled={locked || !canEdit}
                >
                  <legend className="sr-only">Day for {worker.name}</legend>
                  {marks.map((m) => (
                    <button
                      key={m.halfDays}
                      type="button"
                      aria-pressed={mark === m.halfDays}
                      onClick={() => set([worker.id], m.halfDays)}
                      className={cn(
                        "rounded-full px-3 py-1 font-medium text-muted-foreground text-xs disabled:opacity-60",
                        mark === m.halfDays &&
                          "bg-background text-foreground shadow-xs"
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </fieldset>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          className="md:m-3"
          title="No crew on this project"
          description="Add workers in the Crew tab, then log the days they work here."
        />
      )}
    </div>
  )
}
