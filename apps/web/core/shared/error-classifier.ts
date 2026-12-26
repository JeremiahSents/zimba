import { ApplicationError, type ErrorCode, errorCodes } from "./errors"

const CONNECTION_CODES = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "08P01",
  "57P01",
  "57P02",
  "57P03",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
])
const TIMEOUT_CODES = new Set(["57014", "ETIMEDOUT", "ESOCKETTIMEDOUT"])

type DriverError = Error & {
  code?: string
  constraint?: string
  cause?: unknown
}

function getDriverError(error: unknown): DriverError | undefined {
  if (!(error instanceof Error)) return undefined
  const candidate = error as DriverError
  if (candidate.code) return candidate
  return candidate.cause instanceof Error
    ? getDriverError(candidate.cause)
    : candidate
}

function hasEmailServiceError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const candidate = error as { code?: unknown; cause?: unknown }
  if (candidate.code === "EMAIL_SERVICE_ERROR") return true
  return hasEmailServiceError(candidate.cause)
}

/** Use cases throw their own error class, whose message is written for people. */
function fromUseCase(error: unknown, operation?: string) {
  if (!(error instanceof Error) || error.name !== "ApplicationError") return
  const { code, fieldErrors } = error as Error & {
    code: ErrorCode
    fieldErrors?: Record<string, string[]>
  }
  if (!errorCodes.includes(code)) return
  return new ApplicationError(code, error.message, {
    cause: error,
    fieldErrors,
    operation,
  })
}

export function classifyError(
  error: unknown,
  operation?: string
): ApplicationError {
  if (error instanceof ApplicationError) return error
  const useCaseError = fromUseCase(error, operation)
  if (useCaseError) return useCaseError

  const driverError = getDriverError(error)
  const code = driverError?.code

  if (hasEmailServiceError(error)) {
    return new ApplicationError(
      "EXTERNAL_SERVICE_FAILED",
      "The invitation email could not be sent. Please check email configuration and try again.",
      { cause: error, operation, retryable: true }
    )
  }

  if (code === "23505") {
    return new ApplicationError("CONFLICT", undefined, {
      cause: error,
      operation,
    })
  }
  if (code && new Set(["23502", "23503", "23514", "22P02"]).has(code)) {
    return new ApplicationError("VALIDATION_FAILED", undefined, {
      cause: error,
      operation,
    })
  }
  if (code && TIMEOUT_CODES.has(code)) {
    return new ApplicationError("DATABASE_TIMEOUT", undefined, {
      cause: error,
      operation,
    })
  }
  if (code && CONNECTION_CODES.has(code)) {
    return new ApplicationError("DATABASE_UNAVAILABLE", undefined, {
      cause: error,
      operation,
    })
  }
  if (code === "40001" || code === "40P01") {
    return new ApplicationError(
      "DATABASE_UNAVAILABLE",
      "The request was interrupted. Please try again.",
      { cause: error, operation, retryable: true }
    )
  }
  return new ApplicationError("INTERNAL_ERROR", undefined, {
    cause: error,
    operation,
  })
}
