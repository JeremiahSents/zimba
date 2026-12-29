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
  /** Reserved for the main action, progress and money that is settled. */
  green: "#007957",
  mint: "#e6f5ef",
  ink: "#10191b",
  muted: "#5f6d70",
  line: "#e4e9e8",
  /** Quiet fill: unselected pills, icon circles, tracks. */
  soft: "#eff2f1",
  /** The page behind white surfaces. */
  canvas: "#f8faf9",
  red: "#ac241c",
  redSoft: "#fcecea",
  amber: "#a04f09",
  amberSoft: "#fcf3e5",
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
    borderRadius: 16,
    borderColor: colors.line,
    backgroundColor: "white",
    padding: 16,
    gap: 10,
  },
  title: {
    fontFamily: "Geist-SemiBold",
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.9,
    color: colors.ink,
  },
  heading: {
    fontFamily: "Geist-SemiBold",
    fontSize: 17,
    color: colors.ink,
    letterSpacing: -0.4,
  },
  body: { fontFamily: "Geist-SemiBold", fontSize: 15, color: colors.ink },
  note: {
    fontFamily: "Geist-Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  link: {
    fontFamily: "Geist-SemiBold",
    color: colors.muted,
    fontSize: 14,
    paddingVertical: 12,
  },
  search: {
    backgroundColor: colors.soft,
    color: colors.ink,
    borderRadius: 24,
    paddingHorizontal: 18,
    height: 46,
    fontFamily: "Geist-Regular",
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
        fontFamily: "Geist-SemiBold",
        fontSize: 12,
        borderRadius: 8,
        overflow: "hidden",
        backgroundColor: waiting ? colors.amberSoft : colors.mint,
        color: waiting ? colors.amber : colors.green,
        paddingHorizontal: 8,
        paddingVertical: 3,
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

export function Missing() {
  return (
    <Page title="Record unavailable">
      <Link href="/" replace style={s.link}>
        Return to Home
      </Link>
    </Page>
  )
}
