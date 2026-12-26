import { type PayPeriod, periodName } from "@workspace/api/schemas"
import { File, Paths } from "expo-file-system"
import * as Sharing from "expo-sharing"
import { downloadPayrollPdf, expenseRequest } from "@/core/auth/client"

/** Writes PDF bytes to a temporary file and opens the system preview and share sheet. */
export async function sharePdfBytes(name: string, bytes: ArrayBuffer) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing is unavailable on this device.")
  const file = new File(Paths.cache, `${name.replace(/[^\w.-]+/g, "-")}.pdf`)
  file.create({ overwrite: true })
  try {
    await file.write(new Uint8Array(bytes))
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf",
    })
  } finally {
    if (file.exists) file.delete()
  }
}

/** Downloads a receipt or payment voucher PDF and shares it. */
export async function sharePdf(slug: string, id: string, voucher = false) {
  const response = await expenseRequest(slug, { pdf: id, voucher })
  await sharePdfBytes(
    `${voucher ? "Voucher" : "Receipt"}-${id}`,
    await response.arrayBuffer()
  )
}

/** Shares the group sheet for a pay run. */
export async function sharePayRunPdf(
  slug: string,
  run: PayPeriod & { id: string },
  projectName = "Project"
) {
  await sharePdfBytes(
    `Payroll ${projectName} ${periodName(run)}`,
    await downloadPayrollPdf(slug, run.id)
  )
}

export async function sharePayslipPdf(
  slug: string,
  run: PayPeriod & { id: string },
  worker: { id: string; name: string }
) {
  await sharePdfBytes(
    `Payslip ${worker.name} ${periodName(run)}`,
    await downloadPayrollPdf(slug, run.id, worker.id)
  )
}
