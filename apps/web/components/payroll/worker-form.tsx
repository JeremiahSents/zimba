"use client"

import {
  labourLine,
  type PayBasis,
  type PayrollWorker,
  payBases,
  payBasisLabels,
  rateLabel,
} from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { type FormEvent, useState } from "react"
import { BudgetLinePicker } from "@/components/payroll/budget-line-picker"
import {
  usePayroll,
  usePayrollChange,
} from "@/components/payroll/payroll-context"
import { Picker } from "@/components/shared/picker"

export function WorkerForm({
  worker,
  projectId: initialProject,
  onClose,
}: {
  worker?: PayrollWorker
  projectId?: string
  onClose: () => void
}) {
  const { projects, today } = usePayroll()
  const { pending, send } = usePayrollChange()
  const active = projects.filter((p) => p.status === "active")
  const [projectId, setProjectId] = useState(
    worker?.projectId ?? initialProject ?? active[0]?.id ?? ""
  )
  const [chosenLine, setChosenLine] = useState(worker?.budgetItemId ?? null)
  const [name, setName] = useState(worker?.name ?? "")
  const [trade, setTrade] = useState(worker?.trade ?? "")
  const [phone, setPhone] = useState(worker?.phone ?? "")
  const [payBasis, setPayBasis] = useState<PayBasis>(worker?.payBasis ?? "day")
  const [rate, setRate] = useState(worker ? String(worker.rate) : "")
  const [startDate, setStartDate] = useState(worker?.startDate ?? today)
  const project = active.find((p) => p.id === projectId)
  const lineId = chosenLine ?? labourLine(project?.lines ?? [])?.id ?? null
  const ready = project && name.trim() && trade.trim() && Number(rate) >= 1

  function save(event: FormEvent) {
    event.preventDefault()
    send(
      {
        action: "worker",
        id: worker?.id,
        details: {
          projectId,
          budgetItemId: lineId,
          name,
          trade,
          phone: phone.trim() || null,
          payBasis,
          rate: Number(rate),
          startDate,
        },
      },
      {
        success: worker ? "Worker updated" : `${name.trim()} added`,
        done: onClose,
      }
    )
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <SheetHeader>
            <SheetTitle>{worker ? "Edit worker" : "Add worker"}</SheetTitle>
          </SheetHeader>
          <div className="grid flex-1 content-start gap-5 overflow-y-auto px-6">
            <Field>
              <FieldLabel htmlFor="worker-name">Name</FieldLabel>
              <Input
                id="worker-name"
                value={name}
                maxLength={160}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="worker-trade">Trade</FieldLabel>
                <Input
                  id="worker-trade"
                  value={trade}
                  maxLength={120}
                  placeholder="Mason"
                  onChange={(e) => setTrade(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="worker-phone">Phone (optional)</FieldLabel>
                <Input
                  id="worker-phone"
                  type="tel"
                  value={phone}
                  maxLength={40}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="worker-basis">Paid</FieldLabel>
                <Picker
                  id="worker-basis"
                  value={payBasis}
                  options={payBases.map((basis) => ({
                    value: basis,
                    label: payBasisLabels[basis],
                  }))}
                  onChange={(value) => setPayBasis(value as PayBasis)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="worker-rate">Rate (USh)</FieldLabel>
                <Input
                  id="worker-rate"
                  inputMode="numeric"
                  value={rate && Number(rate).toLocaleString("en-US")}
                  onChange={(e) => setRate(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </Field>
            </div>
            <FieldDescription className="-mt-3 text-xs">
              {Number(rate)
                ? `${rateLabel({ payBasis, rate: Number(rate) })}. `
                : ""}
              {payBasis === "month"
                ? "Paid on monthly runs, counting 26 working days."
                : payBasis === "week"
                  ? "Paid on weekly runs, counting 6 working days."
                  : "Paid on weekly runs."}
            </FieldDescription>
            <Field>
              <FieldLabel htmlFor="worker-start">Start date</FieldLabel>
              <Input
                id="worker-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="worker-project">Project</FieldLabel>
              <Picker
                id="worker-project"
                value={projectId}
                placeholder="Choose a project"
                options={active.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(value) => {
                  setProjectId(value)
                  setChosenLine(null)
                }}
              />
            </Field>
            {project ? (
              <Field>
                <FieldLabel htmlFor="worker-line">Budget line</FieldLabel>
                <BudgetLinePicker
                  id="worker-line"
                  project={project}
                  value={lineId}
                  onChange={setChosenLine}
                />
                <FieldDescription className="text-xs">
                  New pay runs start on this line. You can change it on the run.
                </FieldDescription>
              </Field>
            ) : null}
          </div>
          <SheetFooter>
            <Button type="submit" disabled={pending || !ready}>
              {pending ? "Saving…" : "Save worker"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
