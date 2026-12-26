"use client"

import { wagePeriods } from "@workspace/api/schemas"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import { useState } from "react"
import { AttendanceTab } from "@/components/payroll/attendance-tab"
import { BudgetTab } from "@/components/payroll/budget-tab"
import { CrewTab } from "@/components/payroll/crew-tab"
import { PayRunsTab } from "@/components/payroll/pay-runs-tab"
import { PayrollProvider } from "@/components/payroll/payroll-context"
import { PayrollSummary } from "@/components/payroll/payroll-summary"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { Picker } from "@/components/shared/picker"
import type { PayrollPageData } from "@/core/payroll/service"

const tabs = [
  { key: "crew", label: "Crew", Content: CrewTab },
  { key: "attendance", label: "Attendance", Content: AttendanceTab },
  { key: "runs", label: "Pay runs", Content: PayRunsTab },
  { key: "budget", label: "Budget", Content: BudgetTab },
]

export function PayrollPage({ data }: { data: PayrollPageData }) {
  const [projectId, setProjectId] = useState("all")
  const active = data.projects.filter((p) => p.status === "active")
  const periods = wagePeriods(data.payroll, data.projects, data.today).filter(
    (p) => projectId === "all" || p.projectId === projectId
  )
  return (
    <PayrollProvider value={data}>
      <DashboardShell
        title="Payroll"
        description="Pay weekly crew for the days they log, and monthly staff by the day or as a salary."
        action={
          <Picker
            label="Project"
            className="w-56"
            value={projectId}
            onChange={setProjectId}
            options={[
              { value: "all", label: "All projects" },
              ...active.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        }
      >
        <PayrollSummary periods={periods} />
        <Tabs defaultValue="crew" className="gap-5">
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map(({ key, Content }) => (
            <TabsContent key={key} value={key} keepMounted>
              <Content projectId={projectId} periods={periods} />
            </TabsContent>
          ))}
        </Tabs>
      </DashboardShell>
    </PayrollProvider>
  )
}
