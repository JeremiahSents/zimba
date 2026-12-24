import { db } from "@workspace/db"
import { updateUserImage } from "@workspace/db/auth"

/**
 * Copies the photo from a Google account's ID token onto its user. Better Auth
 * can do this itself, but only together with the name, which would undo a name
 * the user has changed. The token was verified before the account was saved.
 */
export async function syncGooglePhoto(account: {
  providerId: string
  userId: string
  idToken?: string | null
}) {
  if (account.providerId !== "google" || !account.idToken) return
  // Never allowed to fail the sign-in.
  try {
    const [, payload = ""] = account.idToken.split(".")
    const { picture } = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    )
    if (typeof picture === "string" && picture)
      await updateUserImage(db, account.userId, picture)
  } catch (error) {
    console.error("Could not save the Google photo", error)
  }
}
