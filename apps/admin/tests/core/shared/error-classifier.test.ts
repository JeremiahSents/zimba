import { ApplicationError as UseCaseError } from "@workspace/api"
import { describe, expect, it, vi } from "vitest"
import { classifyError } from "@/core/shared/error-classifier"

vi.mock("server-only", () => ({}))
vi.mock("@workspace/db", () => ({ db: {} }))

describe("classifyError", () => {
  it("keeps the reason a use case gives for refusing", () => {
    const refused = new UseCaseError(
      "VALIDATION_FAILED",
      "Choose a date within the last billing cycle."
    )
    expect(classifyError(refused, "billing.savePlan")).toMatchObject({
      code: "VALIDATION_FAILED",
      message: "Choose a date within the last billing cycle.",
      retryable: false,
    })
  })

  it("hides the details of an unexpected failure", () => {
    expect(classifyError(new Error("connection string leaked"))).toMatchObject({
      code: "INTERNAL_ERROR",
      message: "The request could not be completed. Please try again.",
    })
  })
})
