import type { MobileWorkspace } from "@workspace/api/schemas"
import { createContext, useContext } from "react"

export const WorkspaceContext = createContext<{
  data: MobileWorkspace
  lastProject: string
  selectProject: (id: string) => void
  switchWorkspace: () => void
  refresh: () => void
  afterSave: () => Promise<void>
  logout: () => void
} | null>(null)
export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error("Workspace required")
  return value
}
