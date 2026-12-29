import {
  CheckmarkCircle02Icon,
  ShieldKeyIcon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { BreadcrumbSetter } from "@/components/breadcrumb-context"
import { AdminDashboardShell } from "@/components/dashboard-shell"
import { StatCard } from "@/components/stat-card"
import { type UserItem, UsersTable } from "@/components/users-table"
import { listPlatformUsers } from "@/core/users/service"

export default async function UsersPage() {
  const users = await listPlatformUsers()

  const tableData: UserItem[] = (users as UserItem[]).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    image: u.image,
    platformRole: u.platformRole,
    primaryOrganization: u.primaryOrganization,
    organizationName: u.organizationName,
    createdAt: u.createdAt,
    deactivatedAt: u.deactivatedAt,
  }))

  const superAdminsCount = users.filter(
    (u) => u.platformRole === "super_admin"
  ).length
  const supportCount = users.filter((u) => u.platformRole === "support").length
  const standardUsersCount = users.filter((u) => !u.platformRole).length

  return (
    <AdminDashboardShell
      boneName="admin-users"
      title="Users"
      description="Platform-wide user management, roles, and organization assignments."
    >
      <BreadcrumbSetter items={[{ label: "Users" }]} />
      {/* ── Top user stats cards row ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title="Total Users"
          value={users.length}
          icon={
            <HugeiconsIcon
              icon={UserGroupIcon}
              strokeWidth={1.7}
              className="size-4"
            />
          }
        />
        <StatCard
          title="Super Admins"
          value={superAdminsCount}
          icon={
            <HugeiconsIcon
              icon={ShieldKeyIcon}
              strokeWidth={1.7}
              className="size-4"
            />
          }
          description="Full system control"
        />
        <StatCard
          title="Support Staff"
          value={supportCount}
          icon={
            <HugeiconsIcon
              icon={UserIcon}
              strokeWidth={1.7}
              className="size-4"
            />
          }
          description="Support access role"
        />
        <StatCard
          title="Standard Users"
          value={standardUsersCount}
          icon={
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              strokeWidth={1.7}
              className="size-4"
            />
          }
          description="Tenant organization members"
        />
      </div>

      {/* ── Real TanStack Table for Users ── */}
      <UsersTable data={tableData} />
    </AdminDashboardShell>
  )
}
