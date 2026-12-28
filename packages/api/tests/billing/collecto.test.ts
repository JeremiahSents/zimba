import { describe, expect, it } from "vitest"
import { readCollectionStatus } from "../../src/billing/collecto"
import { mobileMoneyPhoneSchema } from "../../src/billing/schemas"

describe("readCollectionStatus", () => {
  it("accepts a payment reported beside the id we asked about", () => {
    expect(
      readCollectionStatus(
        {
          status: 200,
          data: {
            status: "SUCCESSFUL",
            transactionId: "tx-1",
            reference: "ZIMBA-1",
            amount: "150,000",
          },
        },
        "tx-1"
      )
    ).toMatchObject({
      state: "succeeded",
      reference: "ZIMBA-1",
      amount: 150_000,
    })
  })

  it.each([
    ["the call itself succeeding", { status: 200, message: "Success" }],
    ["a success with no id", { status: "SUCCESS" }],
    [
      "another payment's success",
      { data: { paymentStatus: "PAID", transactionId: "tx-2" } },
    ],
    ["an unknown status", { data: { paymentStatus: "ON_HOLD" } }],
  ])("does not treat %s as payment", (_, payload) => {
    expect(readCollectionStatus(payload, "tx-1").state).toBe("pending")
  })

  it("reports a declined payment", () => {
    expect(
      readCollectionStatus(
        { data: { data: { paymentStatus: "insufficient funds" } } },
        "tx-1"
      ).state
    ).toBe("failed")
  })
})

describe("mobileMoneyPhoneSchema", () => {
  it.each([
    "0772 123 456",
    "772123456",
    "+256 772-123-456",
    "256772123456",
  ])("normalizes %s", (value) => {
    expect(mobileMoneyPhoneSchema.parse(value)).toBe("256772123456")
  })
  it.each([
    "",
    "0412345678",
    "077212345",
    "+254712345678",
  ])("rejects %s", (value) => {
    expect(mobileMoneyPhoneSchema.safeParse(value).success).toBe(false)
  })
})
