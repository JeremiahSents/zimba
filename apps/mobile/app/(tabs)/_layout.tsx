import Add from "@hugeicons/core-free-icons/Add01Icon"
import Calendar from "@hugeicons/core-free-icons/Calendar03Icon"
import Coins from "@hugeicons/core-free-icons/Coins01Icon"
import Pdf from "@hugeicons/core-free-icons/File02Icon"
import Folder from "@hugeicons/core-free-icons/Folder01Icon"
import Home from "@hugeicons/core-free-icons/Home01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import Menu from "@hugeicons/core-free-icons/Menu01Icon"
import Shop from "@hugeicons/core-free-icons/Store01Icon"
import People from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, Tabs } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { QuickAdd } from "@/components/expenses/quick-add"
import { p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

const tabs = [
  ["index", "Home", Home],
  ["projects", "Projects", Folder],
  ["team", "Team", People],
  ["suppliers", "More", Menu],
] as const
const sections = [
  ["Daily log", "/expenses/daily", Calendar],
  ["Expenses", "/expenses", Invoice],
  ["Unpaid bills", "/expenses?status=outstanding", Invoice],
  ["Suppliers", "/suppliers", Shop],
  ["Documents", "/documents", Pdf],
  ["Payroll budget", "/payroll/budget", Coins],
  ["Invite people", "/payroll/invite", People],
] as const
export default function Navigation() {
  const { bottom } = useSafeAreaInsets()
  const { data, logout, switchWorkspace } = useWorkspace()
  const [menu, show] = useState(false)
  const [quick, add] = useState(false)
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "white" },
      }}
      tabBar={({ state }) => (
        <View
          style={[
            p.row,
            {
              paddingHorizontal: 16,
              backgroundColor: "white",
              paddingTop: 6,
              paddingBottom: Math.max(bottom, 10),
              gap: 12,
            },
          ]}
        >
          <View
            style={[
              p.row,
              {
                gap: 0,
                padding: 5,
                flex: 1,
                borderRadius: 36,
                borderColor: c.line,
                borderWidth: 1,
                backgroundColor: "white",
                boxShadow: "0 4px 18px #12282012",
              },
            ]}
          >
            {tabs.map(([key, title, icon]) => {
              const active = state.routes[state.index].name === key
              return (
                <Pressable
                  accessibilityLabel={title}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  key={key}
                  onPress={() =>
                    key === "suppliers"
                      ? show(true)
                      : router.navigate(key === "index" ? "/" : `/${key}`)
                  }
                  style={[
                    p.row,
                    {
                      flex: active ? 2 : 1,
                      justifyContent: "center",
                      borderRadius: 29,
                      height: 52,
                      backgroundColor: active ? c.soft : "white",
                      gap: 5,
                    },
                  ]}
                >
                  <HugeiconsIcon
                    icon={icon}
                    size={21}
                    color={active ? c.ink : c.muted}
                  />
                  {active && (
                    <Text
                      style={[a.label, { flexShrink: 1 }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {title}
                    </Text>
                  )}
                </Pressable>
              )
            })}
          </View>
          {quick && <QuickAdd close={() => add(false)} />}
          {data.canRecordExpenses && (
            <Pressable
              accessibilityLabel="Quick add"
              onPress={() => add(true)}
              style={[
                p.circle,
                {
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: c.ink,
                },
              ]}
            >
              <HugeiconsIcon icon={Add} size={24} color="white" />
            </Pressable>
          )}
          {menu && (
            <Sheet title="All sections" close={() => show(false)}>
              <Pressable
                style={[
                  p.row,
                  { backgroundColor: c.soft, borderRadius: 12, padding: 14 },
                ]}
                onPress={() => {
                  show(false)
                  switchWorkspace()
                }}
              >
                <View
                  style={[
                    p.circle,
                    { borderRadius: 8, backgroundColor: c.green },
                  ]}
                >
                  <Text style={[a.label, { color: "white" }]}>
                    {data.name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={a.label}>{data.name}</Text>
                  <Text style={p.small}>
                    {data.projects.filter((q) => q.status === "active").length}{" "}
                    active projects · {label(data.role)}
                  </Text>
                </View>
                <Text style={p.link}>Switch</Text>
              </Pressable>
              <Text style={[p.small, { letterSpacing: 1, marginTop: 8 }]}>
                SITE WORK
              </Text>
              <View style={[p.row, { flexWrap: "wrap", rowGap: 16, gap: 0 }]}>
                {sections
                  .filter(
                    ([, url]) => url !== "/payroll/invite" || data.canInvite
                  )
                  .map(([name, url, icon]) => (
                    <Pressable
                      key={name}
                      style={{ alignItems: "center", gap: 8, width: "25%" }}
                      onPress={() => {
                        show(false)
                        router.push(url)
                      }}
                    >
                      <View
                        style={[
                          p.circle,
                          { width: 54, height: 54, borderRadius: 16 },
                        ]}
                      >
                        <HugeiconsIcon icon={icon} size={22} color={c.ink} />
                      </View>
                      <Text
                        style={[p.small, { textAlign: "center", color: c.ink }]}
                      >
                        {name}
                      </Text>
                    </Pressable>
                  ))}
              </View>
              <View
                style={[
                  p.between,
                  {
                    marginTop: 20,
                    paddingTop: 16,
                    borderTopWidth: 1,
                    borderColor: c.line,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  style={{ flex: 1 }}
                  onPress={() => {
                    show(false)
                    router.push("/profile")
                  }}
                >
                  <Text style={a.label}>
                    {data.userName || label(data.role)}
                  </Text>
                  <Text style={p.link}>Profile & account</Text>
                </Pressable>
                <Text
                  style={[p.link, { color: "#ac241c" }]}
                  onPress={() => {
                    show(false)
                    logout()
                  }}
                >
                  Sign out
                </Text>
              </View>
            </Sheet>
          )}
        </View>
      )}
    >
      {tabs.map(([name, title]) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  )
}
