import { describe, expect, it } from "vitest"
import { formatDays } from "../../pdf/format"
import {
  renderPaymentVoucherPdf,
  renderPayrollSheetPdf,
  renderPayslipPdf,
  renderProjectReportPdf,
  renderReceiptPdf,
} from "../../pdf/render"
import type {
  PaymentVoucherData,
  PayRunHeader,
  PdfWages,
  ProjectReportData,
  ReceiptDocumentData,
} from "../../pdf/types"

/**
 * These render for real rather than mocking @react-pdf/renderer, because the
 * failures worth catching here only happen at render time: a duplicated React
 * instance (the generated `usePdfxTheme` swallows the invalid-hook error and
 * silently falls back to the default theme), a font the standard-14 set does
 * not have, and a component prop mismatch. None of that shows up in a
 * typecheck.
 */

const receipt: ReceiptDocumentData = {
  documentNumber: "ZIM-004821",
  issuedAt: "2026-07-30T09:00:00.000Z",
  expenseDate: "2026-07-28T00:00:00.000Z",
  currency: "UGX",
  organization: {
    name: "Zimba Construction",
    email: "accounts@zimba.test",
    phone: "+256 700 000 000",
  },
  supplier: {
    name: "Kampala Hardware",
    email: "sales@kampalahardware.test",
    phone: null,
  },
  projectName: "Ntinda Site B",
  lines: [
    {
      description: "Cement (50kg)",
      allocationName: "Materials",
      quantity: 40,
      unitRateCents: 3_800_000,
      amountCents: 152_000_000,
    },
    {
      description: "Delivery",
      allocationName: "Logistics",
      quantity: 1,
      unitRateCents: 15_000_000,
      amountCents: 15_000_000,
    },
  ],
  totalCents: 167_000_000,
  paidCents: 67_000_000,
  outstandingCents: 100_000_000,
  settlementStatus: "partially_paid",
  payments: [
    {
      amountCents: 67_000_000,
      currency: "UGX",
      method: "mobile_money",
      reference: "MM-88213",
      paidAt: "2026-07-29T00:00:00.000Z",
    },
  ],
}

const voucher: PaymentVoucherData = {
  voucherNumber: "ZIM-004821-P1",
  issuedAt: "2026-07-30T09:00:00.000Z",
  paidAt: "2026-07-29T00:00:00.000Z",
  amountCents: 67_000_000,
  currency: "UGX",
  method: "mobile_money",
  reference: "MM-88213",
  organization: receipt.organization,
  supplier: receipt.supplier,
  projectName: "Ntinda Site B",
  againstDocumentNumber: "ZIM-004821",
  againstTotalCents: 167_000_000,
  runningPaidCents: 67_000_000,
  runningOutstandingCents: 100_000_000,
}

function expectPdf(buffer: Buffer) {
  expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-")
  expect(buffer.byteLength).toBeGreaterThan(1024)
}

describe("renderReceiptPdf", () => {
  it("renders a PDF", async () => {
    expectPdf(await renderReceiptPdf(receipt))
  })

  it("renders when the receipt has no payments and no project", async () => {
    expectPdf(
      await renderReceiptPdf({
        ...receipt,
        projectName: null,
        expenseDate: null,
        supplier: { name: "Unknown supplier", email: null, phone: null },
        paidCents: 0,
        outstandingCents: receipt.totalCents,
        settlementStatus: "unpaid",
        payments: [],
      })
    )
  })
})

describe("renderPaymentVoucherPdf", () => {
  it("renders a PDF", async () => {
    expectPdf(await renderPaymentVoucherPdf(voucher))
  })

  it("renders a payment that settles nothing", async () => {
    expectPdf(
      await renderPaymentVoucherPdf({
        ...voucher,
        reference: null,
        projectName: null,
        againstDocumentNumber: null,
        againstTotalCents: null,
        runningPaidCents: null,
        runningOutstandingCents: null,
      })
    )
  })
})

const paidRun: PayRunHeader = {
  organizationName: "Zimba Construction",
  projectName: "Ntinda Site B",
  currency: "UGX",
  budgetLineName: "Labour",
  periodLabel: "Dec 2026 · 1 Dec – 31 Dec 2026",
  status: "paid",
  generatedAt: "2026-12-31T09:00:00.000Z",
  payment: {
    method: "mobile_money",
    paidAt: "2026-12-31T00:00:00.000Z",
    reference: "Bulk MoMo 31/12",
    paidBy: "Amina Okello",
  },
}
const draftRun: PayRunHeader = {
  ...paidRun,
  status: "draft",
  budgetLineName: null,
  payment: null,
}
const wages: PdfWages = {
  name: "Kato Brian",
  trade: "Site clerk",
  payBasis: "month",
  rateCents: 50_000_000,
  dailyCents: 1_923_077,
  days: 26,
  grossCents: 50_000_000,
  advanceCents: 5_000_000,
  netCents: 45_000_000,
}

describe("renderPayslipPdf", () => {
  it("shows pay with no logged days as a salary", () => {
    expect(formatDays(0)).toBe("Salary")
    expect(formatDays(2.5)).toBe("2.5")
  })

  it("renders paid and draft payslips", async () => {
    expectPdf(
      await renderPayslipPdf({
        ...paidRun,
        ...wages,
        phone: "+256 700 000 000",
      })
    )
    expectPdf(await renderPayslipPdf({ ...draftRun, ...wages, phone: null }))
  })
})

describe("renderPayrollSheetPdf", () => {
  it("renders a crew that runs onto a second page", async () => {
    expectPdf(
      await renderPayrollSheetPdf({
        ...paidRun,
        workers: Array.from({ length: 60 }, (_, i) => ({
          ...wages,
          name: `Worker ${i + 1}`,
        })),
      })
    )
  })
  it("renders a draft with no wages", async () => {
    expectPdf(await renderPayrollSheetPdf({ ...draftRun, workers: [] }))
  })
})

describe("renderProjectReportPdf", () => {
  const report: ProjectReportData = {
    organizationName: "Zimba Construction",
    projectName: "Ntinda Site B",
    location: "Ntinda",
    currency: "UGX",
    periodLabel: "1 Dec 2026 – 26 Dec 2026",
    generatedAt: "2026-12-26T09:00:00.000Z",
    budgetCents: 900_000_000,
    spentCents: 212_000_000,
    paidCents: 112_000_000,
  }
  const total = {
    days: 34,
    grossCents: 86_000_000,
    advanceCents: 5_000_000,
    netCents: 81_000_000,
  }
  const pages = (buffer: Buffer) =>
    buffer.toString("latin1").match(/\/Type \/Page\b/g)?.length

  it("renders every section, with a page for each payslip", async () => {
    const full: ProjectReportData = {
      ...report,
      lines: [{ name: "Labour", budgetCents: 200_000_000, spentCents: 0 }],
      expenses: [
        {
          date: "2026-12-10",
          supplier: "Kampala Hardware",
          description: "Cement",
          amountCents: 167_000_000,
          paidCents: 67_000_000,
        },
      ],
      payments: [
        {
          date: "2026-12-20",
          payee: "Wages",
          method: "cash",
          reference: null,
          amountCents: 45_000_000,
        },
      ],
      payroll: {
        runs: [
          {
            ...total,
            ...{ grossCents: 36_000_000, advanceCents: 0, days: 8 },
            netCents: 36_000_000,
            periodType: "weekly",
            periodLabel: "Week 52 · 21 Dec – 27 Dec 2026",
            budgetLineName: null,
            workers: 1,
            status: "draft",
            method: null,
            paidAt: null,
          },
          {
            days: 26,
            grossCents: 50_000_000,
            advanceCents: 5_000_000,
            netCents: 45_000_000,
            periodType: "monthly",
            periodLabel: "Dec 2026 · 1 Dec – 31 Dec 2026",
            budgetLineName: "Labour",
            workers: 1,
            status: "paid",
            method: "mobile_money",
            paidAt: "2026-12-20T00:00:00.000Z",
          },
        ],
        workers: [{ ...total, name: "Kato Brian", trade: "Site clerk" }],
        totals: total,
        paidInSpendCents: 45_000_000,
        paidOutsideCents: 1_000_000,
        unpaidCents: 36_000_000,
        spentWithUnpaidCents: 248_000_000,
      },
      payslips: [
        { ...paidRun, ...wages, phone: null },
        { ...draftRun, ...wages, phone: null },
      ],
    }
    const pdf = await renderProjectReportPdf(full)
    const without = await renderProjectReportPdf({ ...full, payslips: [] })
    expectPdf(pdf)
    expect((pages(pdf) ?? 0) - (pages(without) ?? 0)).toBe(2)
  })

  it("renders a period with no wages", async () => {
    const none = { days: 0, grossCents: 0, advanceCents: 0, netCents: 0 }
    const pdf = await renderProjectReportPdf({
      ...report,
      payroll: {
        runs: [],
        workers: [],
        totals: none,
        paidInSpendCents: 0,
        paidOutsideCents: 0,
        unpaidCents: 0,
        spentWithUnpaidCents: report.spentCents,
      },
      payslips: [],
    })
    expect(pages(pdf)).toBe(2)
  })
})
