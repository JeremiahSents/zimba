import "server-only"

import { classifyError } from "./error-classifier"
import { logApplicationError } from "./error-logger"
import type { ErrorCode } from "./errors"

const statuses: Partial<Record<ErrorCode, number>> = {
  VALIDATION_FAILED: 400,
  CONFLICT: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  PAYMENT_REQUIRED: 403,
  NOT_FOUND: 403,
}

/** Renders a private PDF on demand, or answers with a message to show. */
export async function pdfResponse(
  operation: string,
  render: () => Promise<Uint8Array>
) {
  try {
    return new Response(new Uint8Array(await render()), {
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (cause) {
    const error = classifyError(cause, operation)
    const status = statuses[error.code] ?? 500
    if (status === 500) logApplicationError(error, { operation })
    return Response.json({ error: error.message }, { status })
  }
}
