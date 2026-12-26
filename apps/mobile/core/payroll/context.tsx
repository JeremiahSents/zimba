import {
  type MobilePayroll,
  type WagePeriod,
  wagePeriods,
} from "@workspace/api/schemas"
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { loadPayroll } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { today } from "@/lib/ledger"

type State = {
  data: MobilePayroll | null
  /** Due, missed and paid weeks and months across every project. */
  periods: WagePeriod[]
  error: string
  refresh: () => Promise<void>
}
const PayrollContext = createContext<State | null>(null)

/** Loads crew, days and pay runs with the workspace; screens call refresh after a save. */
export function PayrollProvider({ children }: { children: ReactNode }) {
  const { data: workspace } = useWorkspace()
  const [data, set] = useState<MobilePayroll | null>(null)
  const [error, fail] = useState("")
  const latest = useRef(0)
  const { slug } = workspace
  const refresh = useCallback(async () => {
    latest.current += 1
    const request = latest.current
    try {
      const loaded = await loadPayroll(slug)
      if (request !== latest.current) return
      set(loaded)
      fail("")
    } catch (e) {
      if (request !== latest.current) return
      fail(e instanceof Error ? e.message : "Couldn’t load payroll.")
    }
  }, [slug])
  // `workspace` is replaced on pull-to-refresh and when the app is reopened.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload with it
  useEffect(() => {
    void refresh()
  }, [refresh, workspace])
  const periods = useMemo(
    () => (data ? wagePeriods(data, workspace.projects, today()) : []),
    [data, workspace.projects]
  )
  return (
    <PayrollContext.Provider value={{ data, periods, error, refresh }}>
      {children}
    </PayrollContext.Provider>
  )
}

export function usePayroll() {
  const value = useContext(PayrollContext)
  if (!value) throw new Error("PayrollProvider required")
  return value
}
