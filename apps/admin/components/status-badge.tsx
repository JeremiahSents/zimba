import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

export type StatusType =
  | "active"
  | "inactive"
  | "suspended"
  | "pending"
  | "pending_approval"
  | "approved"
  | "rejected"
  /** Display-only alias for "rejected" in the onboarding review UI. */
  | "declined"
  | "resolved"
  | "failed"

interface StatusBadgeProps {
  status: StatusType | string
  className?: string
}

const statusTones: Record<
  string,
  "success" | "warning" | "destructive" | "secondary"
> = {
  active: "success",
  approved: "success",
  resolved: "success",
  paid: "success",
  pending: "warning",
  pending_approval: "warning",
  unconfirmed: "warning",
  partial: "warning",
  suspended: "destructive",
  rejected: "destructive",
  declined: "destructive",
  failed: "destructive",
  locked: "destructive",
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge
      variant={statusTones[status.toLowerCase()] ?? "secondary"}
      className={cn("capitalize", className)}
    >
      {status}
    </Badge>
  )
}
