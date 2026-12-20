import type { MobilePayroll } from "@workspace/api/schemas"
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"
import { loadPayroll } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"

type State = {
  data: MobilePayroll | null
  error: string
  refresh: () => Promise<void>
}
const PayrollContext = createContext<State | null>(null)

/** Loads crew, days and pay runs once per workspace; screens call refresh after a save. */
export function PayrollProvider({ children }: { children: ReactNode }) {
  const { data: workspace } = useWorkspace()
  const [data, set] = useState<MobilePayroll | null>(null)
  const [error, fail] = useState("")
  const refresh = useCallback(async () => {
    try {
      set(await loadPayroll(workspace.slug))
      fail("")
    } catch (e) {
      fail(e instanceof Error ? e.message : "Couldn’t load payroll.")
    }
  }, [workspace.slug])
  useEffect(() => {
    void refresh()
  }, [refresh])
  return (
    <PayrollContext.Provider value={{ data, error, refresh }}>
      {children}
    </PayrollContext.Provider>
  )
}

export function usePayroll() {
  const value = useContext(PayrollContext)
  if (!value) throw new Error("PayrollProvider required")
  return value
}
