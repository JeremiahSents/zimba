import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { SessionGate } from "@/components/auth/session-gate"
import { colors } from "@/components/shared/ui"

export const unstable_settings = { anchor: "(tabs)" }

export default function Layout() {
  return (
    <>
      <StatusBar style="dark" />
      <SessionGate>
        <Stack
          screenOptions={{
            headerTintColor: colors.green,
            headerTitleStyle: { color: colors.ink },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: "white" },
          }}
        >
          <Stack.Screen
            name="(tabs)"
            options={{ headerShown: false, title: "Zimba" }}
          />
          <Stack.Screen name="projects/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="projects/new" options={{ headerShown: false }} />
          <Stack.Screen
            name="suppliers/[id]"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="suppliers/new" options={{ headerShown: false }} />
          <Stack.Screen name="expenses/index" options={{ title: "Expenses" }} />
          <Stack.Screen name="expenses/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="expenses/new" options={{ headerShown: false }} />
        </Stack>
      </SessionGate>
    </>
  )
}
