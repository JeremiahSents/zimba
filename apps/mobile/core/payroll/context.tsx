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
  useState,
} from "react"
import { loadPayroll, snapshots } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { type Load, latestWins, startLoad } from "@/core/workspace/load"
import { today } from "@/lib/ledger"

type State = {
  data: MobilePayroll | null
  /** Due, missed and paid weeks and months across every project. */
  periods: WagePeriod[]
  error: string
  refresh: () => Promise<void>
}
const PayrollContext = createContext<State | null>(null)

/** Shows the payroll loaded with the workspace; screens call refresh after a save. */
export function PayrollProvider({ children }: { children: ReactNode }) {
  const { data: workspace, payrollLoad } = useWorkspace()
  const { slug } = workspace
  const [data, set] = useState(() => snapshots.read("payroll", slug))
  const [error, fail] = useState("")
  const [settle] = useState(() => latestWins<MobilePayroll>())
  const follow = useCallback(
    (load: Load<MobilePayroll>) =>
      settle(
        load,
        (loaded) => {
          set(loaded)
          fail("")
        },
        (e) => fail(e instanceof Error ? e.message : "Couldn’t load payroll.")
      ),
    [settle]
  )
  const refresh = useCallback(
    () => follow(startLoad(loadPayroll(slug))),
    [follow, slug]
  )
  useEffect(() => {
    void follow(payrollLoad)
  }, [follow, payrollLoad])
  const periods = useMemo(
    () => (data ? wagePeriods(data, workspace.projects, today()) : []),
    [data, workspace.projects]
  )
  const value = useMemo(
    () => ({ data, periods, error, refresh }),
    [data, periods, error, refresh]
  )
  return (
    <PayrollContext.Provider value={value}>{children}</PayrollContext.Provider>
  )
}

export function usePayroll() {
  const value = useContext(PayrollContext)
  if (!value) throw new Error("PayrollProvider required")
  return value
}
