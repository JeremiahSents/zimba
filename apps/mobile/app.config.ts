import type { ConfigContext, ExpoConfig } from "expo/config"

const googleIosClientId =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? ""
const googleIosUrlScheme = googleIosClientId
  ? `com.googleusercontent.apps.${googleIosClientId.replace(/\.apps\.googleusercontent\.com$/, "")}`
  : ""

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "Zimba",
  slug: config.slug ?? "zimba",
  plugins: [
    ...(config.plugins ?? []),
    ...(googleIosUrlScheme
      ? [
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: googleIosUrlScheme },
          ] as [string, { iosUrlScheme: string }],
        ]
      : []),
  ],
})
