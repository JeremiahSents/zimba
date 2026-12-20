import { useEffect, useState } from "react"
import { Pressable, Text, View } from "react-native"
import Svg, { Path } from "react-native-svg"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import {
  isAppleSignInAvailable,
  isGoogleSignInConfigured,
  type SocialProvider,
} from "@/core/auth/social"

function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <Path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09Z"
      />
      <Path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </Svg>
  )
}

function AppleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="white"
        d="M16.365 12.63c-.02-2.06 1.68-3.05 1.76-3.1-.96-1.41-2.45-1.6-2.98-1.62-1.26-.13-2.47.75-3.11.75-.64 0-1.63-.73-2.68-.71-1.38.02-2.65.81-3.36 2.05-1.44 2.5-.37 6.19 1.03 8.21.68.99 1.5 2.1 2.57 2.06 1.03-.04 1.42-.67 2.67-.67 1.25 0 1.6.67 2.69.65 1.11-.02 1.81-1.01 2.49-2 .79-1.15 1.11-2.27 1.13-2.33-.02-.01-2.19-.84-2.21-3.29ZM14.32 6.57c.57-.69.95-1.65.85-2.61-.82.03-1.82.55-2.41 1.24-.53.61-.99 1.59-.86 2.53.91.07 1.85-.47 2.42-1.16Z"
      />
    </Svg>
  )
}

export function SocialButtons({
  onSelect,
  disabled = false,
}: {
  onSelect: (provider: SocialProvider) => void
  disabled?: boolean
}) {
  const [appleAvailable, setAppleAvailable] = useState(false)
  const googleConfigured = isGoogleSignInConfigured()

  useEffect(() => {
    let active = true
    void isAppleSignInAvailable()
      .then((available) => {
        if (active) setAppleAvailable(available)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  if (!appleAvailable && !googleConfigured) return null

  return (
    <View style={{ gap: 10 }}>
      {appleAvailable && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onSelect("apple")}
          style={({ pressed }) => ({
            borderRadius: 40,
            backgroundColor: c.ink,
            minHeight: 46,
            paddingHorizontal: 16,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
          })}
        >
          <AppleMark />
          <Text style={[a.label, { color: "white" }]}>Continue with Apple</Text>
        </Pressable>
      )}
      {googleConfigured && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onSelect("google")}
          style={({ pressed }) => ({
            borderRadius: 40,
            backgroundColor: "white",
            borderWidth: 1,
            borderColor: c.line,
            minHeight: 46,
            paddingHorizontal: 16,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
          })}
        >
          <GoogleMark />
          <Text style={[a.label, { color: c.ink }]}>Continue with Google</Text>
        </Pressable>
      )}
    </View>
  )
}
