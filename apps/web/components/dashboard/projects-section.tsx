"use client"

import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Card } from "@workspace/ui/components/card"
import {
  EmptyState,
  EmptyStateRows,
} from "@workspace/ui/components/empty-state"
import { Progress } from "@workspace/ui/components/progress"
import Link from "next/link"
import { useWorkspaceSlug } from "@/components/shared/use-workspace-slug"
import { formatCurrency, formatTitleCase } from "@/lib/format"
import type { ProjectDashboardResponse } from "@/lib/types"

export function ProjectsSection({
  projects,
}: {
  projects: ProjectDashboardResponse[]
}) {
  const slug = useWorkspaceSlug()
  return (
    <section>
      <div className="mb-2 flex flex-row items-center justify-between gap-3">
        <h2 className="font-heading font-medium text-foreground text-sm">
          Active projects
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          nativeButton={false}
          render={<Link href={`/${slug}/projects`} />}
        >
          View all
        </Button>
      </div>
      <ProjectsList projects={projects} />
    </section>
  )
}

export function ProjectsList({
  projects,
  emptyTitle = "No projects yet",
  emptyDescription = "Create your first project to start tracking its budget.",
}: {
  projects: ProjectDashboardResponse[]
  emptyTitle?: string
  emptyDescription?: string
}) {
  return projects.length ? (
    <Card className="gap-0 divide-y divide-border/60 py-0">
      {projects.map((project) => (
        <ProjectRow key={project.id} project={project} />
      ))}
    </Card>
  ) : (
    <EmptyState
      title={emptyTitle}
      description={emptyDescription}
      preview={<EmptyStateRows />}
      className="min-h-[18rem] sm:min-h-[20rem]"
    />
  )
}

export function ProjectRow({ project }: { project: ProjectDashboardResponse }) {
  const slug = useWorkspaceSlug()
  const utilizationPercent = Math.min(Math.max(project.pct, 0), 100)
  const tone =
    project.pct >= 80 ? "critical" : project.pct >= 60 ? "watch" : "healthy"

  return (
    <div className="relative grid gap-x-6 gap-y-3 px-4 py-3 transition-colors hover:bg-muted/40 lg:grid-cols-[minmax(12rem,1fr)_8rem_minmax(16rem,1.4fr)] lg:items-center">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          {/* The link stretches over the row, so the whole row opens the project. */}
          <Link
            href={`/${slug}/projects/${project.id}`}
            className="block truncate font-medium text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {formatTitleCase(project.name)}
          </Link>
          <p className="truncate text-muted-foreground text-xs">
            {[project.location, project.land_size].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Badge variant={budgetTones[tone].badge} className="lg:hidden">
          {budgetTones[tone].label}
        </Badge>
      </div>
      <Badge
        variant={budgetTones[tone].badge}
        className="hidden lg:inline-flex"
      >
        {budgetTones[tone].label}
      </Badge>
      <div>
        <div className="mb-1.5 flex justify-between gap-4 text-xs tabular-nums">
          <span className="text-muted-foreground">
            <span className="font-medium text-foreground">
              {formatCurrency(project.spent)}
            </span>{" "}
            of {formatCurrency(project.budget)}
          </span>
          <span className="font-medium">{Math.round(project.pct)}%</span>
        </div>
        <Progress
          value={utilizationPercent}
          aria-label={`${formatTitleCase(project.name)} budget used`}
          className={budgetTones[tone].progress}
        />
      </div>
    </div>
  )
}

const budgetTones = {
  critical: {
    label: "Critical",
    badge: "destructive",
    progress: "[&_[data-slot=progress-indicator]]:bg-destructive",
  },
  watch: {
    label: "Watch",
    badge: "warning",
    progress: "[&_[data-slot=progress-indicator]]:bg-amber-500",
  },
  healthy: {
    label: "On track",
    badge: "success",
    progress: "[&_[data-slot=progress-indicator]]:bg-primary",
  },
} as const
