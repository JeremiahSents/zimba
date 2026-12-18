import type { BetterAuthPlugin } from "better-auth"
import { bearer } from "better-auth/plugins"

// Keep session refreshes and browser logins from exposing a cookie in a readable header.
const signed = bearer({ requireSignature: true })
export const mobileBearer = {
  ...signed,
  hooks: {
    ...signed.hooks,
    after: signed.hooks.after.map((hook) => ({
      ...hook,
      matcher: (ctx) =>
        ctx.path === "/sign-in/email" &&
        ctx.headers?.get("x-zimba-client") === "mobile",
    })),
  },
} satisfies BetterAuthPlugin
