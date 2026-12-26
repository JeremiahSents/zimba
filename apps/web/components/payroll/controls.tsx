"use client"

import { Download01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { type PayPeriod, periodName } from "@workspace/api/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { useState } from "react"
import { usePayroll } from "@/components/payroll/payroll-context"
import { downloadPdf } from "@/lib/download-pdf"

export function PeriodBadge({ period }: { period: PayPeriod }) {
  return (
    <Badge variant={period.periodType === "monthly" ? "info" : "secondary"}>
      {periodName(period)}
    </Badge>
  )
}

/** Downloads the group sheet for a pay run, or one worker's payslip. */
export function PayrollPdfButton({
  payRunId,
  worker,
  name,
}: {
  payRunId: string
  worker?: { id: string; name: string }
  name: string
}) {
  const { slug } = usePayroll()
  const [busy, setBusy] = useState(false)
  const base = `/api/workspaces/${slug}/payroll/pay-runs/${payRunId}`
  async function download() {
    setBusy(true)
    await downloadPdf(
      worker ? `${base}/payslips/${worker.id}/pdf` : `${base}/pdf`,
      worker ? `Payslip-${worker.name}-${name}` : `Payroll-${name}`
    )
    setBusy(false)
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={download}
      aria-label={worker ? `Download payslip for ${worker.name}` : undefined}
    >
      <HugeiconsIcon icon={Download01Icon} strokeWidth={1.8} />
      {worker ? "Payslip" : "Group PDF"}
    </Button>
  )
}
