import DashboardSquare02Icon from "@hugeicons/core-free-icons/DashboardSquare02Icon"
import FolderKanbanIcon from "@hugeicons/core-free-icons/FolderKanbanIcon"
import MoneyBag02Icon from "@hugeicons/core-free-icons/MoneyBag02Icon"
import UserGroupIcon from "@hugeicons/core-free-icons/UserGroupIcon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { Tabs } from "expo-router"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { colors } from "@/components/shared/ui"

const tabs = [
  ["index", "Home", DashboardSquare02Icon],
  ["projects", "Projects", FolderKanbanIcon],
  ["suppliers", "Suppliers", MoneyBag02Icon],
  ["team", "Team", UserGroupIcon],
] as const

export default function Navigation() {
  const { bottom } = useSafeAreaInsets()
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "white" },
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: colors.mint,
        tabBarStyle: {
          marginHorizontal: 10,
          marginBottom: Math.max(bottom, 10),
          padding: 7,
          height: 72,
          borderRadius: 22,
          borderColor: colors.line,
          borderWidth: 1,
          backgroundColor: "white",
          boxShadow: "0 4px 18px #12282012",
        },
        tabBarItemStyle: { borderRadius: 15, paddingBottom: 5 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      {tabs.map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, color }) => (
              <View
                style={{
                  padding: 5,
                  borderRadius: 16,
                  backgroundColor: focused ? colors.green : "transparent",
                }}
              >
                <HugeiconsIcon
                  icon={icon}
                  size={18}
                  color={focused ? "white" : color}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  )
}
