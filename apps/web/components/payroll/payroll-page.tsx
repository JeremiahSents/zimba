"use client"

import { wagePeriods } from "@workspace/api/schemas"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import { AttendanceTab } from "@/components/payroll/attendance-tab"
import { BudgetTab } from "@/components/payroll/budget-tab"
import { CrewTab } from "@/components/payroll/crew-tab"
import { PayRunsTab } from "@/components/payroll/pay-runs-tab"
import { PayrollCharts } from "@/components/payroll/payroll-charts"
import { PayrollProvider } from "@/components/payroll/payroll-context"
import { PayrollSummary } from "@/components/payroll/payroll-summary"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import type { PayrollPageData } from "@/core/payroll/service"

const tabs = [
  { key: "crew", label: "Crew", Content: CrewTab },
  { key: "attendance", label: "Attendance", Content: AttendanceTab },
  { key: "runs", label: "Pay runs", Content: PayRunsTab },
  { key: "budget", label: "Budget", Content: BudgetTab },
]

export function PayrollPage({ data }: { data: PayrollPageData }) {
  const periods = wagePeriods(data.payroll, data.projects, data.today)
  return (
    <PayrollProvider value={data}>
      <DashboardShell>
        <PayrollSummary periods={periods} />
        <PayrollCharts periods={periods} />
        <Tabs
          defaultValue="crew"
          className="gap-3 md:gap-0 md:overflow-hidden md:rounded-xl md:bg-card md:shadow-xs md:ring-1 md:ring-border"
        >
          <div className="md:border-border/60 md:border-b md:p-3">
            <TabsList>
              {tabs.map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {tabs.map(({ key, Content }) => (
            <TabsContent key={key} value={key} keepMounted>
              <Content periods={periods} />
            </TabsContent>
          ))}
        </Tabs>
      </DashboardShell>
    </PayrollProvider>
  )
}
