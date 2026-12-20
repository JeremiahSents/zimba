import type { BetterAuthPlugin } from "better-auth"
import { bearer } from "better-auth/plugins"

// Keep session refreshes and browser logins from exposing a cookie in a readable header.
const signed = bearer({ requireSignature: true })
const MOBILE_SIGN_IN_PATHS = new Set(["/sign-in/email", "/sign-in/social"])
export const mobileBearer = {
  ...signed,
  hooks: {
    ...signed.hooks,
    after: signed.hooks.after.map((hook) => ({
      ...hook,
      matcher: (ctx) =>
        Boolean(ctx.path && MOBILE_SIGN_IN_PATHS.has(ctx.path)) &&
        ctx.headers?.get("x-zimba-client") === "mobile",
    })),
  },
} satisfies BetterAuthPlugin
