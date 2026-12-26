import { BoneSkeleton } from "@workspace/ui/components/bones"
import { DashboardPageSkeleton } from "@/components/shared/dashboard-page-skeleton"

export default function PayrollLoading() {
  return (
    <BoneSkeleton name="web-payroll" label="Loading payroll">
      <DashboardPageSkeleton />
    </BoneSkeleton>
  )
}
