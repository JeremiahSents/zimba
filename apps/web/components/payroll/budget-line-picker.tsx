"use client"

import { labourLine } from "@workspace/api/schemas"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { toast } from "@workspace/ui/components/sonner"
import { useState, useTransition } from "react"
import {
  type PayrollProject,
  usePayroll,
} from "@/components/payroll/payroll-context"
import { Picker } from "@/components/shared/picker"
import { createBudgetLineAction } from "@/core/payroll/actions"

/** Chooses the budget line wages go to, or creates a Labour line on the spot. */
export function BudgetLinePicker({
  id,
  project,
  value,
  disabled,
  onChange,
}: {
  id?: string
  project: PayrollProject
  value: string | null
  disabled?: boolean
  onChange: (lineId: string) => void
}) {
  return (
    <div className="grid gap-2">
      {project.lines.length ? (
        <Picker
          id={id}
          label="Budget line"
          value={value}
          disabled={disabled}
          placeholder="Choose a budget line"
          options={project.lines.map((l) => ({ value: l.id, label: l.name }))}
          onChange={onChange}
        />
      ) : null}
      {labourLine(project.lines) ? null : (
        <CreateLabourLine project={project} onCreated={onChange} />
      )}
    </div>
  )
}

export function CreateLabourLine({
  project,
  onCreated,
}: {
  project: PayrollProject
  onCreated?: (lineId: string) => void
}) {
  const { canCreateLines } = usePayroll()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("Labour")
  const [budget, setBudget] = useState("")
  const [pending, startTransition] = useTransition()

  if (!canCreateLines)
    return (
      <p className="text-muted-foreground text-xs">
        {project.name} has no Labour budget line. Ask an owner or site manager
        to add one.
      </p>
    )
  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => setOpen(true)}
      >
        Create Labour budget line
      </Button>
    )

  function create() {
    startTransition(async () => {
      const result = await createBudgetLineAction(project.id, {
        name,
        budget: Number(budget),
      })
      if (!result.success) {
        toast.error(result.error.message)
        return
      }
      toast.success(`${name.trim()} added to ${project.name}`)
      setOpen(false)
      onCreated?.(result.data.id)
    })
  }

  return (
    <div className="grid gap-2 rounded-2xl border p-3 sm:grid-cols-[1fr_1fr_auto]">
      <Input
        aria-label="Budget line name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        aria-label="Budget amount"
        inputMode="numeric"
        placeholder="Budget (USh)"
        value={budget && Number(budget).toLocaleString("en-US")}
        onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))}
      />
      <Button
        type="button"
        disabled={pending || !name.trim() || !Number(budget)}
        onClick={create}
      >
        {pending ? "Creating…" : "Create"}
      </Button>
    </div>
  )
}
