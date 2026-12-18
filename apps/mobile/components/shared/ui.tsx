import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { Link } from "expo-router"
import type { ReactNode } from "react"
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

export const colors = {
  green: "#007957",
  mint: "#e7f5ef",
  ink: "#10191b",
  muted: "#54666b",
  line: "#e1e8e7",
  soft: "#f4f7f6",
}
export const s = StyleSheet.create({
  page: { padding: 20, gap: 16, paddingBottom: 36 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    borderColor: colors.line,
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 28,
    letterSpacing: -0.9,
    fontWeight: "700",
    color: colors.ink,
  },
  heading: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.ink,
    letterSpacing: -0.35,
  },
  body: { fontSize: 15, fontWeight: "600", color: colors.ink },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  link: {
    color: colors.green,
    fontWeight: "600",
    fontSize: 15,
    paddingVertical: 12,
  },
  search: {
    backgroundColor: colors.soft,
    color: colors.ink,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 16,
  },
})

export function Page({
  title,
  tab = false,
  standalone = false,
  children,
}: {
  title?: string
  tab?: boolean
  standalone?: boolean
  children: ReactNode
}) {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "white" }}
      edges={
        standalone
          ? ["top", "left", "right", "bottom"]
          : tab
            ? ["top", "left", "right"]
            : ["bottom", "left", "right"]
      }
    >
      <ScrollView
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {tab && (
          <View style={[s.row, { justifyContent: "flex-start", gap: 6 }]}>
            <Image
              source={require("../../assets/icon.png")}
              style={{ width: 32, height: 32, borderRadius: 8 }}
            />
            <Text style={s.body}>Zimba</Text>
            <WorkspaceMenu />
          </View>
        )}
        {title && (
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

function WorkspaceMenu() {
  const { data, switchWorkspace, refresh } = useWorkspace()
  return (
    <>
      <Pressable
        style={{ flex: 1, paddingVertical: 12 }}
        accessibilityRole="button"
        accessibilityLabel={`${data.name}, switch workspace or sign out`}
        onPress={switchWorkspace}
      >
        <Text numberOfLines={1} style={s.body}>
          {data.name} ▾
        </Text>
        {data.viaGrant && <Text style={s.note}>Temporary access</Text>}
      </Pressable>
      <Text accessibilityRole="button" style={s.link} onPress={refresh}>
        Refresh
      </Text>
    </>
  )
}

export function Section({ title, href }: { title: string; href?: string }) {
  return (
    <View style={s.row}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {href && (
        <Link
          accessibilityLabel={`View all ${title}`}
          href={href}
          style={s.link}
        >
          View all
        </Link>
      )}
    </View>
  )
}

export function CardLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <Link href={href} asChild>
      <Pressable
        style={({ pressed }) => [
          s.card,
          pressed && { backgroundColor: colors.soft },
        ]}
      >
        {children}
      </Pressable>
    </Link>
  )
}

export function Chevron() {
  return (
    <HugeiconsIcon icon={ArrowRight01Icon} size={18} color={colors.muted} />
  )
}

export function Badge({ status }: { status: string }) {
  const waiting = !["active", "paid"].includes(status)
  return (
    <Text
      style={{
        fontSize: 12,
        fontWeight: "600",
        borderRadius: 7,
        overflow: "hidden",
        backgroundColor: waiting ? "#f4e9c9" : colors.mint,
        color: waiting ? "#805912" : colors.green,
        paddingHorizontal: 9,
        paddingVertical: 5,
      }}
    >
      {label(status)}
    </Text>
  )
}

export function Search({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <TextInput
      accessibilityLabel={placeholder}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={s.search}
      value={value}
      autoCorrect={false}
      returnKeyType="search"
      onChangeText={onChange}
    />
  )
}

export function Filters({
  items,
  value,
  onChange,
}: {
  items: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <View style={[s.row, { justifyContent: "flex-start", gap: 6 }]}>
      {items.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          accessibilityState={{ selected: value === item }}
          onPress={() => onChange(item)}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: value === item ? "white" : colors.muted,
              backgroundColor: value === item ? colors.green : colors.soft,
              padding: 10,
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            {label(item)}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

export function Missing() {
  return (
    <Page title="Record unavailable">
      <Link href="/" replace style={s.link}>
        Return to Home
      </Link>
    </Page>
  )
}
