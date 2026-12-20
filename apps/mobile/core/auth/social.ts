import type * as GoogleSignIn from "@react-native-google-signin/google-signin"
import * as AppleAuthentication from "expo-apple-authentication"
import Constants, { ExecutionEnvironment } from "expo-constants"
import { Platform } from "react-native"

export type SocialProvider = "google" | "apple"

export type SocialIdentity = {
  provider: SocialProvider
  idToken: string
  email?: string
  firstName?: string
  lastName?: string
}

const googleWebClientId = () =>
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? ""
const googleIosClientId = () =>
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? ""

export function isGoogleSignInConfigured() {
  return googleWebClientId().length > 0
}

export function canUseGoogleSignIn() {
  return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
}

type GoogleSignInModule = typeof GoogleSignIn
let googleModule: GoogleSignInModule | null | undefined
let googleConfigured = false

function loadGoogleModule(): GoogleSignInModule | null {
  if (googleModule !== undefined) return googleModule
  try {
    googleModule =
      require("@react-native-google-signin/google-signin") as GoogleSignInModule
  } catch {
    googleModule = null
  }
  return googleModule
}

export async function signInWithGoogle(): Promise<SocialIdentity | null> {
  if (!canUseGoogleSignIn())
    throw new Error(
      "Google sign-in requires a Zimba development or store build. Continue with email in Expo Go."
    )
  const webClientId = googleWebClientId()
  const google = loadGoogleModule()
  if (!webClientId || !google)
    throw new Error("Google sign-in is not configured for this build.")

  if (!googleConfigured) {
    const iosClientId = googleIosClientId()
    google.GoogleSignin.configure({
      webClientId,
      ...(iosClientId ? { iosClientId } : {}),
      scopes: ["openid", "profile", "email"],
      offlineAccess: false,
    })
    googleConfigured = true
  }

  await google.GoogleSignin.hasPlayServices({
    showPlayServicesUpdateDialog: true,
  })
  await google.GoogleSignin.signOut().catch(() => undefined)

  try {
    const response = await google.GoogleSignin.signIn()
    if (response.type !== "success") return null
    const idToken = response.data.idToken
    if (!idToken) throw new Error("Google did not return an identity token.")
    return {
      provider: "google",
      idToken,
      email: response.data.user.email || undefined,
    }
  } catch (error) {
    if (
      google.isErrorWithCode(error) &&
      (error.code === google.statusCodes.SIGN_IN_CANCELLED ||
        error.code === google.statusCodes.IN_PROGRESS)
    )
      return null
    throw error
  }
}

export async function isAppleSignInAvailable() {
  if (Platform.OS !== "ios") return false
  return AppleAuthentication.isAvailableAsync()
}

export async function signInWithApple(): Promise<SocialIdentity | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    })
    if (!credential.identityToken)
      throw new Error("Apple did not return an identity token.")
    return {
      provider: "apple",
      idToken: credential.identityToken,
      email: credential.email || undefined,
      firstName: credential.fullName?.givenName?.trim() || undefined,
      lastName: credential.fullName?.familyName?.trim() || undefined,
    }
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ERR_REQUEST_CANCELED"
    )
      return null
    throw error
  }
}
