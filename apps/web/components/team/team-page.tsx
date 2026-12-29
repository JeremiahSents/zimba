"use client"

import { UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { useState } from "react"
import { DashboardShell } from "@/components/shared/dashboard-shell"
import { ErrorNotice } from "@/components/shared/error-notice"
import { StatCard } from "@/components/shared/stat-card"
import { TeamTable } from "@/components/team/team-table"
import type { PublicError } from "@/core/shared/errors"
import { inviteMemberAction } from "@/core/team/actions"
import type { TeamMember } from "@/lib/types"

const inviteRoles = [
  { label: "Site manager", value: "site_manager" },
  { label: "Owner", value: "owner" },
] as const

type InviteRole = (typeof inviteRoles)[number]["value"]

export function TeamPage({
  members,
  invitations,
  canInvite,
  canRemoveMembers,
  currentUserId,
}: {
  members: TeamMember[]
  invitations: { id: string; email: string; role: string }[]
  canInvite: boolean
  canRemoveMembers: boolean
  currentUserId: string
}) {
  const [showInvite, setShowInvite] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState<PublicError | null>(null)
  const [inviteRole, setInviteRole] = useState<InviteRole>("site_manager")
  const stats = [
    ["Team members", String(members.length), "With dashboard access"],
    [
      "Managers",
      String(
        members.filter((member) =>
          ["owner", "site_manager", "Owner / Admin", "Site manager"].includes(
            member.role
          )
        ).length
      ),
      "Owner and site manager roles",
    ],
    [
      "Pending invites",
      String(invitations.length),
      "Invitation links awaiting acceptance",
    ],
  ]
  return (
    <DashboardShell>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        {stats.map(([label = "", value = "", detail]) => (
          <StatCard key={label} label={label} value={value} detail={detail} />
        ))}
      </div>
      <Card>
        <CardHeader className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <CardTitle>Team access</CardTitle>
            <CardDescription>
              Invite people and manage access roles.
            </CardDescription>
          </div>
          {canInvite && (
            <Button size="sm" onClick={() => setShowInvite((value) => !value)}>
              <HugeiconsIcon icon={UserAdd01Icon} strokeWidth={1.5} />
              Invite member
            </Button>
          )}
        </CardHeader>
        {showInvite && (
          <CardContent>
            <form
              className="grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2"
              action={async (formData) => {
                const result = await inviteMemberAction({
                  email: String(formData.get("email")),
                  role: inviteRole,
                })
                setError(null)
                if (!result.success) return setError(result.error)
                setMessage(result.data.message)
              }}
            >
              <div>
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" name="email" type="email" required />
              </div>
              <div>
                <Label htmlFor="invite-role">Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(value) =>
                    setInviteRole((value ?? "site_manager") as InviteRole)
                  }
                >
                  <SelectTrigger id="invite-role" className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {inviteRoles.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit">Send invitation</Button>
                {error && (
                  <div className="mt-2">
                    <ErrorNotice error={error} />
                  </div>
                )}
                {message && (
                  <p
                    className="mt-2 text-muted-foreground text-sm"
                    role="status"
                  >
                    {message}
                  </p>
                )}
              </div>
            </form>
          </CardContent>
        )}
      </Card>
      <TeamTable
        members={members}
        title="Team members"
        canRemove={canRemoveMembers}
        currentUserId={currentUserId}
      />
    </DashboardShell>
  )
}
