"use client"

import type { MobilePayrollChange } from "@workspace/api/schemas"
import { toast } from "@workspace/ui/components/sonner"
import { createContext, useContext, useTransition } from "react"
import { changePayrollAction } from "@/core/payroll/actions"
import type { PayrollPageData } from "@/core/payroll/service"

export type PayrollProject = PayrollPageData["projects"][number]

const PayrollContext = createContext<PayrollPageData | null>(null)
export const PayrollProvider = PayrollContext.Provider

export function usePayroll() {
  const data = useContext(PayrollContext)
  if (!data) throw new Error("usePayroll needs a PayrollProvider")
  return data
}

/** Sends one payroll change. Failures become a toast; success runs `done`. */
export function usePayrollChange() {
  const [pending, startTransition] = useTransition()
  function send(
    change: MobilePayrollChange,
    { success, done }: { success?: string; done?: (id: string) => void } = {}
  ) {
    startTransition(async () => {
      const result = await changePayrollAction(change)
      if (!result.success) {
        toast.error(result.error.message)
        return
      }
      if (success) toast.success(success)
      done?.(result.data.id)
    })
  }
  return { pending, send }
}
