import { ApplicationError } from "@workspace/api"

/** Tells the mobile app why a workspace locked for non-payment will not open. */
export function lockedResponse(error: unknown) {
  return error instanceof ApplicationError && error.code === "PAYMENT_REQUIRED"
    ? Response.json(
        { error: error.message, locked: true },
        { status: 403, headers: { "Cache-Control": "private, no-store" } }
      )
    : null
}
