import Arrow from "@hugeicons/core-free-icons/ArrowLeft01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import type { MobileWorkspace } from "@workspace/api/schemas"
import { router } from "expo-router"
import type { ReactElement, ReactNode } from "react"
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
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
    fontFamily: "Geist-Regular",
    fontSize: 12,
    lineHeight: 17,
    color: c.muted,
  },
  // Inline beside a large figure: no lineHeight, which Android would apply to the whole line.
  unit: {
    fontFamily: "Geist-Regular",
    fontSize: 13,
    letterSpacing: 0,
    color: c.muted,
  },
  unitCopy: {
    fontFamily: "Geist-Regular",
    fontSize: 15,
    letterSpacing: 0,
    color: c.muted,
  },
  title: {
    fontFamily: "Geist-SemiBold",
    fontSize: 22,
    letterSpacing: -0.7,
    color: c.ink,
  },
  num: {
    fontSize: 32,
    fontFamily: "Geist-SemiBold",
    letterSpacing: -1.4,
    fontVariant: ["tabular-nums"],
    color: c.ink,
  },
  link: { ...a.label, color: c.muted, fontSize: 13, paddingVertical: 8 },
  rule: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    backgroundColor: c.soft,
  },
  panel: {
    backgroundColor: "white",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 10,
    flexGrow: 1,
  },
  listRow: { backgroundColor: "white", paddingHorizontal: 20 },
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
      ? ["Over budget", c.red, c.redSoft]
      : pct >= 80
        ? ["Near limit", c.amber, c.amberSoft]
        : pct < 10
          ? ["Started", c.muted, c.soft]
          : ["On track", c.green, c.mint]
  return { name, color, bg, pct }
}
export function Meter({ item }: { item: Pick<Project, "budget" | "spent"> }) {
  const { pct, color } = health(item)
  return (
    <View style={{ height: 6, backgroundColor: c.soft, borderRadius: 8 }}>
      <View
        style={{
          height: 6,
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
              fontSize: 12,
              color: h.color,
              backgroundColor: h.bg,
              paddingVertical: 3,
              paddingHorizontal: 8,
              borderRadius: 8,
              overflow: "hidden",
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
export function BackButton({
  onPress,
  disabled = false,
}: {
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={p.circle}
    >
      <HugeiconsIcon icon={Arrow} size={22} color={c.ink} />
    </Pressable>
  )
}
function DashboardFrame({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.canvas }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

/** The page behind every overview: a tinted header above a white panel. */
export function Dashboard({
  header,
  children,
}: {
  header: ReactNode
  children: ReactNode
}) {
  const { refresh } = useWorkspace()
  return (
    <DashboardFrame>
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
    </DashboardFrame>
  )
}
export type ListSection<Item> = { key: string; title?: string; data: Item[] }

/** A Dashboard whose panel ends in a long list, rendering only the rows on screen. */
export function DashboardList<Item, Section extends ListSection<Item>>({
  header,
  children,
  sections,
  itemKey,
  renderItem,
  renderHeading,
}: {
  header: ReactNode
  /** Shown in the panel above the list. */
  children?: ReactNode
  /** Leave out empty sections. */
  sections: Section[]
  itemKey: (item: Item) => string
  renderItem: (item: Item, last: boolean, section: Section) => ReactElement
  renderHeading?: (section: Section) => ReactElement
}) {
  const { refresh } = useWorkspace()
  return (
    <DashboardFrame>
      <SectionList<Item, Section>
        sections={sections}
        keyExtractor={itemKey}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refresh} />
        }
        ListHeaderComponent={
          <>
            <View style={{ padding: 16, gap: 16 }}>{header}</View>
            <View style={[p.panel, { paddingBottom: 10 }]}>{children}</View>
          </>
        }
        renderSectionHeader={
          renderHeading &&
          (({ section }) => (
            <View style={p.listRow}>{renderHeading(section)}</View>
          ))
        }
        renderItem={({ item, index, section }) => (
          <View style={p.listRow}>
            {renderItem(item, index === section.data.length - 1, section)}
          </View>
        )}
        renderSectionFooter={() => <View style={[p.listRow, { height: 10 }]} />}
        ListFooterComponent={<View style={{ height: 10 }} />}
        ListFooterComponentStyle={{ flexGrow: 1, backgroundColor: "white" }}
      />
    </DashboardFrame>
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
          style={[p.pill, n === value && { backgroundColor: c.ink }]}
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
