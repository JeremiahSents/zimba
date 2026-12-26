import { BoneCapture } from "@workspace/ui/components/bones"
import type { Metadata } from "next"

import { ReportsPage } from "@/components/reports/reports-page"
import type { ReportSearch } from "@/core/reports/selection"
import { getReportsPageData } from "@/core/reports/service"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Reports | Zimba",
  description: "Spending and payroll reports for each project, as a PDF.",
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>
  searchParams: Promise<ReportSearch>
}) {
  const [{ workspaceSlug }, search] = await Promise.all([params, searchParams])
  const data = await getReportsPageData(workspaceSlug, search)
  return (
    <BoneCapture name="web-reports">
      <ReportsPage data={data} />
    </BoneCapture>
  )
}
