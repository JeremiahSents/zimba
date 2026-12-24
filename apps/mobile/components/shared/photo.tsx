import { Image, StyleSheet } from "react-native"

/** Covers the initials it sits on. They stay visible while it loads or if it fails. */
export function Photo({ uri }: { uri: string | null }) {
  if (!uri) return null
  return (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  )
}
