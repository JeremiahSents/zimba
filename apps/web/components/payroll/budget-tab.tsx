"use client"

import { type WagePeriod, wageLine } from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { EmptyState } from "@workspace/ui/components/empty-state"
import { BudgetImpact } from "@/components/payroll/budget-impact"
import { CreateLabourLine } from "@/components/payroll/budget-line-picker"
import { usePayroll } from "@/components/payroll/payroll-context"

/** Each project's labour line: spent so far, plus wages logged but not paid. */
export function BudgetTab({
  projectId,
  periods,
}: {
  projectId: string
  periods: WagePeriod[]
}) {
  const { payroll, projects } = usePayroll()
  const shown = projects.filter(
    (p) => p.status === "active" && (projectId === "all" || p.id === projectId)
  )
  if (!shown.length)
    return (
      <EmptyState
        title="No active projects"
        description="Labour budgets show up here once a project is under way."
      />
    )
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {shown.map((project) => {
        const line = wageLine(payroll, project)
        const unpaid = periods
          .filter((p) => p.projectId === project.id && p.status !== "paid")
          .reduce((sum, p) => sum + p.amount, 0)
        const over = line && line.spent + unpaid > line.budget
        return (
          <section
            key={project.id}
            className="grid content-start gap-4 rounded-xl border bg-card p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading font-semibold">{project.name}</h2>
              {over ? <Badge variant="destructive">Over budget</Badge> : null}
            </div>
            {line ? (
              <BudgetImpact line={line} wages={unpaid} />
            ) : (
              <>
                <p className="text-muted-foreground text-sm">
                  No Labour line, so wages have no budget to track against.
                </p>
                <CreateLabourLine project={project} />
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
