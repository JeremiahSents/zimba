"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

/** A select for a short list of labelled values. */
export function Picker({
  id,
  label,
  value,
  options,
  placeholder,
  disabled,
  onChange,
  className = "w-full",
}: {
  id?: string
  label?: string
  value: string | null
  options: { value: string; label: string }[]
  placeholder?: string
  disabled?: boolean
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue placeholder={placeholder}>
          {options.find((o) => o.value === value)?.label ?? placeholder}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
