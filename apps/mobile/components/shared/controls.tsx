import { useFocusEffect } from "expo-router"
import type { ReactNode } from "react"
import { useCallback, useState } from "react"
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import Svg, { Path } from "react-native-svg"
import { colors as c } from "@/components/shared/ui"

export const a = StyleSheet.create({
  title: {
    fontFamily: "Geist-SemiBold",
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.9,
    color: c.ink,
  },
  copy: {
    fontFamily: "Geist-Regular",
    fontSize: 15,
    lineHeight: 21,
    color: c.muted,
  },
  label: { fontFamily: "Geist-SemiBold", fontSize: 14, color: c.ink },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  footer: { marginTop: "auto", paddingTop: 24, gap: 8 },
  error: {
    fontFamily: "Geist-Regular",
    color: c.red,
    fontSize: 15,
    lineHeight: 21,
  },
  field: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
  },
})
export function Screen({
  children,
  back,
  title,
}: {
  children: ReactNode
  back?: () => void
  title?: string
}) {
  useFocusEffect(
    useCallback(() => {
      if (!back) return
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back()
        return true
      })
      return () => sub.remove()
    }, [back])
  )
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            width: "100%",
            maxWidth: 540,
            alignSelf: "center",
            paddingHorizontal: title ? 16 : 24,
            paddingBottom: 16,
            paddingTop: 8,
          }}
        >
          {back && (
            <View
              style={{
                alignItems: "center",
                justifyContent: "center",
                minHeight: 48,
                marginBottom: 16,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={back}
                style={{
                  position: "absolute",
                  left: -18,
                  width: 48,
                  height: 48,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Svg width={24} height={24}>
                  <Path
                    d="M15 6L9 12L15 18"
                    fill="none"
                    stroke={c.ink}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </Pressable>
              {title ? (
                <Text style={a.label}>{title}</Text>
              ) : (
                <View style={[a.row, { gap: 6 }]}>
                  <Logo size={28} />
                  <Text style={[a.title, { fontSize: 22, color: c.green }]}>
                    zimba
                  </Text>
                </View>
              )}
            </View>
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Image
        accessibilityLabel="Zimba"
        source={require("../../assets/logo.png")}
        style={{ width: size * 1.48, height: size * 1.48 }}
      />
    </View>
  )
}
export function Action({
  label,
  onPress,
  disabled = false,
  quiet = false,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  quiet?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 40,
        backgroundColor: quiet ? "transparent" : c.green,
        minHeight: 46,
        paddingHorizontal: 16,
        paddingVertical: 10,
        justifyContent: "center",
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Text
        style={[
          a.label,
          { textAlign: "center", color: quiet ? c.ink : "white" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  )
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [focused, focus] = useState(false)
  const [show, toggle] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      <Text style={a.label}>{label}</Text>
      <View style={[a.field, focused && { borderColor: c.ink }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          style={{
            flex: 1,
            fontFamily: "Geist-Regular",
            color: c.ink,
            fontSize: 16,
            paddingVertical: 12,
          }}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          {...props}
          secureTextEntry={props.secureTextEntry && !show}
        />
        {props.secureTextEntry && (
          <Text
            accessibilityRole="button"
            onPress={() => toggle(!show)}
            style={[a.copy, { paddingVertical: 12, paddingLeft: 10 }]}
          >
            {show ? "Hide" : "Show"}
          </Text>
        )}
      </View>
    </View>
  )
}
