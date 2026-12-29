"use client"

import {
  ArchiveRestoreIcon,
  Delete02Icon,
  FolderKanbanIcon,
  MoneyBag02Icon,
  PiggyBankIcon,
  PlusSignIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@workspace/ui/components/button"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ProjectCharts } from "@/components/projects/project-charts"
import { ProjectInsightsRow } from "@/components/projects/project-insights-row"
import { ProjectsTable } from "@/components/projects/projects-table"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { StatCard } from "@/components/shared/stat-card"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import {
  deleteProjectAction,
  restoreProjectAction,
} from "@/core/projects/actions"
import { formatCurrency, formatPercent } from "@/lib/format"
import { getProjectHealth, spendByMonth } from "@/lib/project-insights"
import type {
  DashboardOverviewData,
  ProjectDashboardResponse,
} from "@/lib/types"

export function ProjectsPage({
  data,
  archivedProjects,
}: {
  data: DashboardOverviewData
  archivedProjects: ProjectDashboardResponse[]
}) {
  const { projects } = data
  const slug = useWorkspaceSlug()
  const now = new Date()

  // Spending on archived projects is not part of the budgets shown here.
  const activeIds = new Set(projects.map((project) => project.id))
  const expenses = data.expenses.filter((expense) =>
    activeIds.has(expense.project_id ?? "")
  )

  const months = spendByMonth(expenses, now)

  const budget = projects.reduce((sum, project) => sum + project.budget, 0)
  const spent = projects.reduce((sum, project) => sum + project.spent, 0)
  const onTrack = projects.filter(
    (project) => getProjectHealth(project.pct) === "healthy"
  ).length
  const stats = [
    {
      label: "Active projects",
      value: String(projects.length),
      detail: `${onTrack} on track`,
      icon: FolderKanbanIcon,
    },
    {
      label: "Total budget",
      value: formatCurrency(budget),
      detail: "Across active projects",
      icon: Wallet02Icon,
    },
    {
      label: "Total spent",
      value: formatCurrency(spent),
      detail: `${formatPercent((spent / Math.max(budget, 1)) * 100)} of budget`,
      icon: MoneyBag02Icon,
      series: months.map((month) => month.spent),
    },
    {
      label: spent > budget ? "Over budget" : "Left to spend",
      value: formatCurrency(Math.abs(budget - spent)),
      detail: "Budget less spending",
      icon: PiggyBankIcon,
    },
  ]

  const newProject = (
    <Button
      size="sm"
      nativeButton={false}
      render={<Link href={`/${slug}/projects/new`} />}
    >
      <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} />
      New project
    </Button>
  )

  return (
    <DashboardShell>
      {projects.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((stat) => (
              <StatCard key={stat.label} {...stat} />
            ))}
          </div>
          <ProjectCharts expenses={expenses} months={months} />
          <ProjectInsightsRow
            projects={projects}
            expenses={expenses}
            now={now}
          />
          <ProjectsTable projects={projects} action={newProject} />
        </>
      ) : (
        <EmptyState
          title="No projects yet"
          description="Create your first project to start tracking its budget."
          preview={<EmptyStateRows />}
          action={newProject}
          className="min-h-[18rem] sm:min-h-[20rem]"
        />
      )}

      <ArchivedProjectsSection projects={archivedProjects} />
    </DashboardShell>
  )
}

function ArchivedProjectsSection({
  projects,
}: {
  projects: ProjectDashboardResponse[]
}) {
  const slug = useWorkspaceSlug()
  const router = useRouter()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [isPending, startTransition] = useTransition()

  if (projects.length === 0) return null

  function restoreProject(project: ProjectDashboardResponse) {
    setError("")
    setPendingId(project.id)
    startTransition(async () => {
      const result = await restoreProjectAction(project.id)
      setPendingId(null)
      if (!result.success) {
        setError(result.error.message)
        return
      }
      router.refresh()
    })
  }

  function deleteProject(project: ProjectDashboardResponse) {
    if (
      !window.confirm(
        `Delete ${project.name}? This permanently removes the archived project and connected records.`
      )
    ) {
      return
    }
    setError("")
    setPendingId(project.id)
    startTransition(async () => {
      const result = await deleteProjectAction(project.id)
      setPendingId(null)
      if (!result.success) {
        setError(result.error.message)
        return
      }
      router.refresh()
    })
  }

  return (
    <section>
      <div className="mb-3">
        <h2 className="font-heading font-medium text-foreground text-sm">
          Archived projects
        </h2>
        <p className="text-muted-foreground text-xs">
          Restore a project to active work or remove it permanently.
        </p>
      </div>
      {error && (
        <p className="mb-3 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-destructive text-xs">
          {error}
        </p>
      )}
      <div className="divide-y divide-border/60 rounded-xl bg-card shadow-xs ring-1 ring-border">
        {projects.map((project) => {
          const disabled = isPending && pendingId === project.id
          return (
            <div
              key={project.id}
              className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="min-w-0">
                <Link
                  href={`/${slug}/projects/${project.id}`}
                  className="block truncate font-medium text-sm hover:text-primary"
                >
                  {project.name}
                </Link>
                <p className="mt-1 truncate text-muted-foreground text-xs">
                  {project.location} - {formatCurrency(project.budget)}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={() => restoreProject(project)}
                  disabled={disabled}
                  aria-label={`Restore ${project.name}`}
                  title="Restore"
                >
                  <HugeiconsIcon icon={ArchiveRestoreIcon} strokeWidth={1.8} />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => deleteProject(project)}
                  disabled={disabled}
                  aria-label={`Delete ${project.name}`}
                  title="Delete"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
