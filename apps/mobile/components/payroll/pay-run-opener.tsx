import { type WagePeriod, wageLine } from "@workspace/api/schemas"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useRef } from "react"
import { useSubmission } from "@/components/expenses/fields"
import { savePayroll } from "@/core/auth/client"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"

type Period = Pick<WagePeriod, "projectId" | "periodType" | "periodStart">

/** Builds a pay run from the days logged, then shows it. */
export function useCreatePayRun(navigate: "push" | "replace") {
  const { data } = useWorkspace()
  const { refresh } = usePayroll()
  const { run, busy, error } = useSubmission()
  const visit = useRef(0)
  useFocusEffect(
    useCallback(
      () => () => {
        visit.current += 1
      },
      []
    )
  )
  function create(
    { projectId, periodType, periodStart }: Period,
    lineId: string
  ) {
    run(async () => {
      const started = visit.current
      const id = await savePayroll(data.slug, {
        action: "prepare",
        projectId,
        lineId,
        periodType,
        periodStart,
      })
      await refresh()
      // Whoever has moved on may have changed the days, so the draft isn't fresh.
      if (visit.current === started)
        router[navigate](`/payroll/run/${id}?fresh=1`)
    })
  }
  return { create, busy, error }
}

/**
 * Opens the pay run for a project's week or month. When the project has no line
 * for labour and its workers have none saved, it asks for one first.
 */
export function usePayRunOpener() {
  const { data } = useWorkspace()
  const payroll = usePayroll()
  const { create, busy, error } = useCreatePayRun("push")
  function open(period: WagePeriod) {
    if (period.status === "paid" && period.run) {
      router.push(`/payroll/run/${period.run.id}`)
      return
    }
    const { projectId, periodType, periodStart } = period
    const project = data.projects.find((q) => q.id === projectId)
    const line =
      payroll.data && project && wageLine(payroll.data, project, period)
    // The pay run screen brings a draft up to date itself.
    if (line && line.id === period.run?.lineId)
      router.push(`/payroll/run/${period.run.id}`)
    else if (line) create(period, line.id)
    else
      router.push({
        pathname: "/payroll/run/prepare",
        params: { projectId, periodType, periodStart },
      })
  }
  return { open, busy, error }
}
