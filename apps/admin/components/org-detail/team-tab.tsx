import { TeamTable } from "@/components/org-detail/team-table"

type Member = {
  id: string
  userId: string
  role: string
  createdAt: Date
  user: { name: string; email: string; image?: string | null }
}

export function OrgDetailTeamTab({ members }: { members: Member[] }) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <section>
        <p className="mb-2 font-medium text-primary text-xs">
          Organization members
        </p>
      </section>

      <TeamTable members={members} title="Team members" />
    </div>
  )
}
