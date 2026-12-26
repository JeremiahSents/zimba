import { BoneCapture } from "@workspace/ui/components/bones"
import type { Metadata } from "next"
import { PayrollPage } from "@/components/payroll/payroll-page"
import { getPayrollPageData } from "@/core/payroll/service"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Payroll | Zimba",
  description: "Crew, days worked, pay runs and payslips for each project.",
}

export default async function Page({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>
}) {
  const { workspaceSlug } = await params
  const data = await getPayrollPageData(workspaceSlug)
  return (
    <BoneCapture name="web-payroll">
      <PayrollPage data={data} />
    </BoneCapture>
  )
}
