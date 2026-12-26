import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Report from "@hugeicons/core-free-icons/ChartHistogramIcon"
import Coins from "@hugeicons/core-free-icons/Coins01Icon"
import Documents from "@hugeicons/core-free-icons/File02Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import Menu from "@hugeicons/core-free-icons/Menu01Icon"
import Shop from "@hugeicons/core-free-icons/Store01Icon"
import Invite from "@hugeicons/core-free-icons/UserAdd01Icon"
import People from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { red } from "@/components/payroll/ui"
import { p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"
import { initials } from "@/lib/payroll"

const sections = [
  { name: "Reports", url: "/documents/report", icon: Report },
  { name: "Documents", url: "/documents", icon: Documents },
  { name: "Daily log", url: "/expenses?view=day", icon: Calendar },
  { name: "Unpaid bills", url: "/expenses?view=unpaid", icon: Invoice },
  { name: "Suppliers", url: "/expenses?view=suppliers", icon: Shop },
  { name: "Payroll budget", url: "/payroll?view=budget", icon: Coins },
  { name: "App members", url: "/members", icon: People },
  { name: "Invite people", url: "/members/invite", icon: Invite },
] as const

/** The menu button for a header. It opens every section of the workspace. */
export function AllSectionsButton() {
  const [open, show] = useState(false)
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="All sections"
        onPress={() => show(true)}
        style={[p.circle, { backgroundColor: "white" }]}
      >
        <HugeiconsIcon icon={Menu} size={20} color={c.ink} />
      </Pressable>
      {open && <AllSectionsSheet close={() => show(false)} />}
    </>
  )
}

function AllSectionsSheet({ close }: { close: () => void }) {
  const { data, logout, switchWorkspace } = useWorkspace()
  const active = data.projects.filter((q) => q.status === "active").length
  function leave(go: () => void) {
    close()
    go()
  }
  return (
    <Sheet title="All sections" close={close}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Switches to another workspace"
        style={[
          p.row,
          { backgroundColor: c.soft, borderRadius: 12, padding: 14 },
        ]}
        onPress={() => leave(switchWorkspace)}
      >
        <View style={[p.circle, { borderRadius: 8, backgroundColor: c.green }]}>
          <Text style={[a.label, { color: "white" }]}>
            {initials(data.name)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={a.label}>{data.name}</Text>
          <Text style={p.small}>
            {active} active {active === 1 ? "project" : "projects"} ·{" "}
            {label(data.role)}
          </Text>
        </View>
        <Text style={p.link}>Switch</Text>
      </Pressable>
      <View
        style={[
          p.row,
          { flexWrap: "wrap", alignItems: "flex-start", rowGap: 16, gap: 0 },
          { marginTop: 8 },
        ]}
      >
        {sections
          .filter(({ url }) => url !== "/members/invite" || data.canInvite)
          .map(({ name, url, icon }) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={name}
              style={({ pressed }) => ({
                alignItems: "center",
                gap: 8,
                width: "25%",
                opacity: pressed ? 0.6 : 1,
              })}
              onPress={() => leave(() => router.navigate(url))}
            >
              <View
                style={[p.circle, { width: 54, height: 54, borderRadius: 16 }]}
              >
                <HugeiconsIcon icon={icon} size={22} color={c.ink} />
              </View>
              <Text style={[p.small, { textAlign: "center", color: c.ink }]}>
                {name}
              </Text>
            </Pressable>
          ))}
      </View>
      <View
        style={[
          p.between,
          {
            marginTop: 12,
            paddingTop: 16,
            borderTopWidth: 1,
            borderColor: c.line,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          style={{ flex: 1 }}
          onPress={() => leave(() => router.navigate("/profile"))}
        >
          <Text style={a.label}>{data.userName || label(data.role)}</Text>
          <Text style={p.link}>Profile & account</Text>
        </Pressable>
        <Text
          accessibilityRole="button"
          style={[p.link, { color: red, padding: 12 }]}
          onPress={() => leave(logout)}
        >
          Sign out
        </Text>
      </View>
    </Sheet>
  )
}
