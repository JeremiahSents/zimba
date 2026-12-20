"use server"
import { submitApplication } from "./submit-application"
export type DemoRequestState = {
  status: "idle" | "success" | "error"
  error?: string
  fieldErrors?: {
    fullName?: string
    companyName?: string
    email?: string
  }
  /** Echoed back so a rejected submission does not empty the form. */
  values?: {
    fullName?: string
    companyName?: string
    email?: string
  }
}

/**
 * Public on purpose: this runs from the marketing site for a visitor with no
 * account. Approval is what creates anything — this only records the request
 * and notifies both sides.
 */
export async function requestDemo(
  _previousState: DemoRequestState,
  formData: FormData
): Promise<DemoRequestState> {
  const values = {
    fullName: readField(formData, "fullName"),
    companyName: readField(formData, "companyName"),
    email: readField(formData, "email"),
  }

  try {
    await submitApplication(values)
  } catch (error) {
    return { ...toDemoRequestState(error), values }
  }
  return { status: "success" }
}

function readField(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim()
}

function toDemoRequestState(error: unknown): DemoRequestState {
  const fieldErrors = extractFieldErrors(error)
  if (fieldErrors) return { status: "error", fieldErrors }

  console.error("Demo request failed", error)
  return {
    status: "error",
    error:
      error instanceof Error
        ? error.message
        : "We could not send your request. Please try again.",
  }
}

function extractFieldErrors(
  error: unknown
): DemoRequestState["fieldErrors"] | null {
  if (!error || typeof error !== "object") return null
  const raw = (error as { fieldErrors?: Record<string, string[]> }).fieldErrors
  if (!raw) return null
  const fieldErrors: NonNullable<DemoRequestState["fieldErrors"]> = {}
  if (raw.fullName?.length) fieldErrors.fullName = "Enter your full name."
  if (raw.companyName?.length)
    fieldErrors.companyName = "Enter your company name."
  if (raw.email?.length) fieldErrors.email = "Enter a valid email address."
  return Object.keys(fieldErrors).length ? fieldErrors : null
}
