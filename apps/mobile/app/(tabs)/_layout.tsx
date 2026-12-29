import Add from "@hugeicons/core-free-icons/Add01Icon"
import Folder from "@hugeicons/core-free-icons/Folder01Icon"
import Home from "@hugeicons/core-free-icons/Home01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import People from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, Tabs } from "expo-router"
import { type ComponentProps, memo } from "react"
import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { amber } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { dueToday } from "@/lib/payroll"

const tabs = [
  { name: "index", title: "Home", icon: Home },
  { name: "projects", title: "Projects", icon: Folder },
  { name: "expenses", title: "Expenses", icon: Invoice },
  { name: "payroll", title: "Payroll", icon: People },
]

type TabBarProps = Pick<
  Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0],
  "state" | "navigateToTab"
>

/** The navigator passes new props on every render, so only its routes are compared. */
const sameTabs = ({ state: x }: TabBarProps, { state: y }: TabBarProps) =>
  x.index === y.index && x.routes.every((route, i) => route === y.routes[i])

const TabBar = memo(function TabBar({ state, navigateToTab }: TabBarProps) {
  const { bottom } = useSafeAreaInsets()
  const { data } = useWorkspace()
  const { periods } = usePayroll()
  const wagesWaiting = periods.some(
    (w) => w.status === "missed" || (w.status === "due" && dueToday(w))
  )
  return (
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
        accessibilityRole="tablist"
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
        {tabs.map(({ name, title, icon }) => {
          const route = state.routes.find((r) => r.name === name)
          const active = route === state.routes[state.index]
          const color = active ? c.ink : c.muted
          const dot = name === "payroll" && wagesWaiting
          return (
            <Pressable
              accessibilityLabel={
                dot ? `${title}, wages waiting to be paid` : title
              }
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={name}
              onPress={() => {
                if (route && !active) navigateToTab(route.key)
              }}
              style={{
                flex: 1,
                height: 52,
                alignItems: "center",
                justifyContent: "center",
                gap: 3,
                borderRadius: 29,
                backgroundColor: active ? c.soft : "white",
              }}
            >
              <View>
                <HugeiconsIcon
                  icon={icon}
                  size={21}
                  strokeWidth={active ? 2 : 1.5}
                  color={color}
                />
                {dot && (
                  <View
                    style={{
                      position: "absolute",
                      top: -3,
                      right: -5,
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      borderWidth: 2,
                      borderColor: active ? c.soft : "white",
                      backgroundColor: amber,
                    }}
                  />
                )}
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={[a.label, { fontSize: 11, color }]}
              >
                {title}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {data.canRecordExpenses && (
        <Pressable
          accessibilityLabel="Quick expense"
          accessibilityRole="button"
          onPress={() => router.push("/expenses/quick")}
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
    </View>
  )
}, sameTabs)

const renderTabBar = ({ state, navigateToTab }: TabBarProps) => (
  <TabBar state={state} navigateToTab={navigateToTab} />
)

export default function Navigation() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "white" },
        freezeOnBlur: true,
      }}
      tabBar={renderTabBar}
    >
      {tabs.map(({ name, title }) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  )
}
