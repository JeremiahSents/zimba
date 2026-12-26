import Building from "@hugeicons/core-free-icons/Building03Icon"
import Report from "@hugeicons/core-free-icons/ChartHistogramIcon"
import Delete from "@hugeicons/core-free-icons/Delete02Icon"
import Documents from "@hugeicons/core-free-icons/File02Icon"
import Lock from "@hugeicons/core-free-icons/LockPasswordIcon"
import Logout from "@hugeicons/core-free-icons/Logout03Icon"
import Mail from "@hugeicons/core-free-icons/Mail01Icon"
import Invite from "@hugeicons/core-free-icons/UserAdd01Icon"
import People from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native"
import { router } from "expo-router"
import { type ReactNode, useState } from "react"
import { Alert, Pressable, Text, View } from "react-native"
import { p } from "@/components/projects/project"
import { a, Screen } from "@/components/shared/controls"
import { Photo } from "@/components/shared/photo"
import { Chevron, colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

const red = "#ac241c"
const providers: Record<string, string> = {
  credential: "Password",
  google: "Google",
  apple: "Apple",
}

export default function Profile() {
  const { data, logout, switchWorkspace, deleteAccount } = useWorkspace()
  const [deleting, setDeleting] = useState(false)
  const name = data.userName || data.userEmail
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("")
  const runsAlone = data.role === "owner" && data.members.length <= 1

  const confirmDelete = () =>
    Alert.alert(
      "Delete your account?",
      [
        "This permanently deletes your Zimba account and signs you out on every device.",
        runsAlone
          ? `You're the only member of ${data.name}, so it will be deleted too, with all its projects, receipts and payroll.`
          : "Receipts and records you entered stay with your workspaces.",
        "This can't be undone.",
      ].join("\n\n"),
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: async () => {
            setDeleting(true)
            try {
              await deleteAccount()
            } catch (error) {
              setDeleting(false)
              Alert.alert(
                "Account not deleted",
                error instanceof Error && error.message
                  ? error.message
                  : "Please try again."
              )
            }
          },
        },
      ]
    )

  return (
    <Screen title="Profile" back={() => !deleting && router.back()}>
      <View style={[p.row, { gap: 14, marginBottom: 8 }]}>
        <View
          style={[
            p.circle,
            {
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: c.mint,
              overflow: "hidden",
            },
          ]}
        >
          <Text style={[a.label, { fontSize: 18, color: c.green }]}>
            {initials || "?"}
          </Text>
          <Photo uri={data.userImage} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[p.title, { fontSize: 20 }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={p.small} numberOfLines={1}>
            {label(data.role)} · {data.name}
          </Text>
        </View>
      </View>

      <Group title="Personal details">
        <Row icon={Mail} title="Email" value={data.userEmail} />
        <Row
          icon={Lock}
          title="Sign-in"
          value={
            data.signInMethods
              .map((m) => providers[m] ?? label(m))
              .join(", ") || "—"
          }
          last
        />
      </Group>

      <Group title="Workspace">
        <Row
          icon={Building}
          title="Switch workspace"
          value={data.name}
          onPress={switchWorkspace}
        />
        <Row
          icon={People}
          title="App members & roles"
          value={String(data.members.length)}
          onPress={() => router.push("/members")}
          last={!data.canInvite}
        />
        {data.canInvite && (
          <Row
            icon={Invite}
            title="Invite people"
            onPress={() => router.push("/members/invite")}
            last
          />
        )}
      </Group>

      <Group title="Records">
        <Row
          icon={Documents}
          title="Documents"
          onPress={() => router.push("/documents")}
        />
        <Row
          icon={Report}
          title="Reports"
          onPress={() => router.push("/documents/report")}
          last
        />
      </Group>

      <View style={{ marginTop: 20, borderTopWidth: 1, borderColor: c.line }}>
        <Row icon={Logout} title="Sign out" tone={red} onPress={logout} />
        <Row
          icon={Delete}
          title={deleting ? "Deleting account…" : "Delete account"}
          tone={red}
          onPress={deleting ? undefined : confirmDelete}
          last
        />
      </View>
      <Text style={[p.small, { marginTop: 4 }]}>
        Deleting your account removes your sign-in and personal details for
        good.
      </Text>
    </Screen>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={[p.small, { fontFamily: "Geist-SemiBold" }]}>{title}</Text>
      {children}
    </View>
  )
}

function Row({
  icon,
  title,
  value,
  onPress,
  tone = c.ink,
  last = false,
}: {
  icon: IconSvgElement
  title: string
  value?: string
  onPress?: () => void
  tone?: string
  last?: boolean
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        p.row,
        {
          gap: 14,
          minHeight: 60,
          borderBottomWidth: last ? 0 : 1,
          borderColor: c.line,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <View
        style={[
          p.circle,
          {
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: tone === c.ink ? c.soft : "#fdecea",
          },
        ]}
      >
        <HugeiconsIcon icon={icon} size={18} color={tone} />
      </View>
      <Text style={[a.label, { fontSize: 15, color: tone }]}>{title}</Text>
      <Text
        style={[p.small, { flex: 1, fontSize: 13, textAlign: "right" }]}
        numberOfLines={1}
      >
        {value}
      </Text>
      {onPress && tone === c.ink ? <Chevron /> : null}
    </Pressable>
  )
}
