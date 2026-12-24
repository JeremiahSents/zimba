import Cancel from "@hugeicons/core-free-icons/Cancel01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import type { MobileWorkspace } from "@workspace/api/schemas"
import { router } from "expo-router"
import type { ReactNode } from "react"
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"

export type Project = MobileWorkspace["projects"][number]
export const p = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  small: {
    fontFamily: "Geist_400Regular",
    fontSize: 12,
    lineHeight: 17,
    color: c.muted,
  },
  // Inline beside a large figure: no lineHeight, which Android would apply to the whole line.
  unit: { fontFamily: "Geist_400Regular", fontSize: 12, color: c.muted },
  unitCopy: { fontFamily: "Geist_400Regular", fontSize: 15, color: c.muted },
  title: {
    fontFamily: "Geist_600SemiBold",
    fontSize: 22,
    letterSpacing: -0.7,
    color: c.ink,
  },
  num: {
    fontSize: 35,
    fontFamily: "Geist_700Bold",
    letterSpacing: -1.6,
    fontVariant: ["tabular-nums"],
    color: c.ink,
  },
  link: { ...a.label, color: c.green, fontSize: 13, paddingVertical: 8 },
  rule: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: c.line,
    gap: 8,
  },
  pill: {
    borderRadius: 32,
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    backgroundColor: "white",
  },
  panel: {
    backgroundColor: "white",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 10,
    flexGrow: 1,
  },
  circle: {
    height: 40,
    width: 40,
    borderRadius: 20,
    backgroundColor: c.soft,
    alignItems: "center",
    justifyContent: "center",
  },
})
export function compact(n: number) {
  const unit = Math.abs(n) >= 1e9 ? 1e9 : Math.abs(n) >= 1e6 ? 1e6 : 1
  return unit === 1
    ? n.toLocaleString("en-US", { maximumFractionDigits: 0 })
    : (n / unit).toFixed(unit === 1e9 ? 2 : 1) + (unit === 1e9 ? "B" : "M")
}
export function health({ budget, spent }: Pick<Project, "budget" | "spent">) {
  const pct = budget ? (100 * spent) / budget : spent ? 101 : 0
  const [name, color, bg] =
    pct > 100
      ? ["Over budget", "#ac241c", "#fcecea"]
      : pct >= 80
        ? ["Near limit", "#a04f09", "#fcf3e5"]
        : pct < 10
          ? ["Started", c.muted, c.soft]
          : ["On track", c.green, c.mint]
  return { name, color, bg, pct }
}
export function Meter({ item }: { item: Pick<Project, "budget" | "spent"> }) {
  const { pct, color } = health(item)
  return (
    <View style={{ height: 7, backgroundColor: c.soft, borderRadius: 8 }}>
      <View
        style={{
          height: 7,
          borderRadius: 8,
          backgroundColor: color,
          width: `${Math.max(0, Math.min(100, pct))}%` as `${number}%`,
        }}
      />
    </View>
  )
}
export function ProjectCard({ project: q }: { project: Project }) {
  const h = health(q)
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/projects/${q.id}`)}
      style={p.rule}
    >
      <View style={p.between}>
        <Text style={[a.label, { fontSize: 16, flex: 1 }]}>{q.name}</Text>
        <Text
          style={[
            a.label,
            {
              fontSize: 11,
              color: h.color,
              backgroundColor: h.bg,
              paddingVertical: 4,
              paddingHorizontal: 8,
              borderRadius: 16,
            },
          ]}
        >
          {h.name === "Near limit" ? `${Math.floor(h.pct)}% used` : h.name}
        </Text>
      </View>
      <Text style={[p.small, { marginTop: -5 }]}>
        {[q.location, q.buildingType].filter(Boolean).join(" · ")}
      </Text>
      <Text
        accessibilityLabel={`${money(q.spent, q.currency)} of ${money(q.budget, q.currency)}`}
        style={a.label}
      >
        {q.currency} {compact(q.spent)}{" "}
        <Text style={p.small}>of {compact(q.budget)}</Text>
      </Text>
      <Meter item={q} />
    </Pressable>
  )
}
export function Dashboard({
  header,
  children,
}: {
  header: ReactNode
  children: ReactNode
}) {
  const { refresh } = useWorkspace()
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.soft }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refresh} />
        }
      >
        <View style={{ padding: 16, gap: 16 }}>{header}</View>
        <View style={p.panel}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  )
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#10232255",
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Dismiss"
          onPress={close}
        />
        <SafeAreaView
          edges={["bottom"]}
          style={[p.panel, { flexGrow: 0, maxHeight: "90%", paddingTop: 10 }]}
        >
          <View
            style={{
              width: 40,
              height: 5,
              borderRadius: 5,
              alignSelf: "center",
              backgroundColor: c.line,
            }}
          />
          <View style={p.between}>
            <Text style={p.title}>{title}</Text>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={p.circle}
            >
              <HugeiconsIcon icon={Cancel} size={18} color={c.ink} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: 14 }}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  )
}
export function Pills({
  items,
  value,
  change,
}: {
  items: string[]
  value: string
  change: (n: string) => void
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, alignItems: "center" }}
    >
      {items.map((n) => (
        <Pressable
          key={n}
          accessibilityRole="button"
          accessibilityState={{ selected: n === value }}
          onPress={() => change(n)}
          style={[
            p.pill,
            {
              backgroundColor: n === value ? c.ink : "transparent",
              borderColor: n === value ? c.ink : c.line,
              borderWidth: 1,
            },
          ]}
        >
          <Text
            style={[
              a.label,
              { fontSize: 13, color: n === value ? "white" : c.ink },
            ]}
          >
            {n}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}
