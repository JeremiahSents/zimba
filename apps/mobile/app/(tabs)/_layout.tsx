import Add from "@hugeicons/core-free-icons/Add01Icon"
import Folder from "@hugeicons/core-free-icons/Folder01Icon"
import Home from "@hugeicons/core-free-icons/Home01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import People from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router, Tabs } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { QuickAdd } from "@/components/expenses/quick-add"
import { amber } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { usePayroll } from "@/core/payroll/context"
import { useWorkspace } from "@/core/workspace/context"
import { dueToday } from "@/lib/payroll"

const tabs = [
  ["index", "Home", Home],
  ["projects", "Projects", Folder],
  ["expenses", "Expenses", Invoice],
  ["payroll", "Payroll", People],
] as const

export default function Navigation() {
  const { bottom } = useSafeAreaInsets()
  const { data } = useWorkspace()
  const { periods } = usePayroll()
  const [quick, add] = useState(false)
  const wagesWaiting = periods.some(
    (w) => w.status === "missed" || (w.status === "due" && dueToday(w))
  )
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
            {tabs.map(([key, title, icon]) => {
              const active = state.routes[state.index].name === key
              const color = active ? c.green : c.muted
              const dot = key === "payroll" && wagesWaiting
              return (
                <Pressable
                  accessibilityLabel={
                    dot ? `${title}, wages waiting to be paid` : title
                  }
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  key={key}
                  onPress={() =>
                    router.navigate(key === "index" ? "/" : `/${key}`)
                  }
                  style={{
                    flex: 1,
                    height: 52,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 3,
                    borderRadius: 29,
                    backgroundColor: active ? c.mint : "white",
                  }}
                >
                  <View>
                    <HugeiconsIcon icon={icon} size={21} color={color} />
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
                          borderColor: active ? c.mint : "white",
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
          {quick && <QuickAdd close={() => add(false)} />}
          {data.canRecordExpenses && (
            <Pressable
              accessibilityLabel="Quick add"
              accessibilityRole="button"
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
        </View>
      )}
    >
      {tabs.map(([name, title]) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  )
}
