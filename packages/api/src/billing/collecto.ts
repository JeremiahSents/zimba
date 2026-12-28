/**
 * Mobile money through Collecto. It only answers an allowlisted address, so
 * calls go through the static-IP relay that Coinz runs. The wallet is shared
 * with Coinz: Zimba's payments are the ones whose reference starts with ZIMBA-.
 */

type Payload = Record<string, unknown>

export type PromptResult =
  | { state: "sent"; transactionId: string }
  | { state: "rejected"; message: string }
  /** The prompt may or may not have reached the phone. */
  | { state: "unknown" }

export type CollectionStatus = {
  state: "succeeded" | "failed" | "pending"
  /** Null when Collecto did not repeat them. */
  reference: string | null
  amount: number | null
  message: string | null
}

function relay() {
  const url = process.env.COLLECTO_RELAY_URL?.trim().replace(/\/+$/, "")
  const secret = process.env.COLLECTO_RELAY_SECRET?.trim()
  return url && secret ? { url, secret } : null
}

export function isCollectoConfigured() {
  return relay() !== null
}

async function call(method: string, body: Payload): Promise<Payload> {
  const config = relay()
  if (!config) throw new Error("Collecto relay is not configured")
  const response = await fetch(`${config.url}/collecto/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-relay-secret": config.secret,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const payload: unknown = await response.json()
  if (!response.ok) throw new Error(`Collecto ${method}: ${response.status}`)
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    throw new Error(`Collecto ${method}: unreadable answer`)
  return payload as Payload
}

/** Collecto puts fields at the root, under data, or under data.data. */
function levels(payload: Payload): Payload[] {
  const found = [payload]
  let current: unknown = payload.data
  while (current && typeof current === "object" && !Array.isArray(current)) {
    found.unshift(current as Payload)
    current = (current as Payload).data
  }
  return found
}

function read(payload: Payload, keys: string[]): string | null {
  for (const level of levels(payload))
    for (const key of keys) {
      const value = level[key]
      if (typeof value === "string" && value.trim()) return value.trim()
      if (typeof value === "number" && Number.isFinite(value))
        return String(value)
    }
  return null
}

const ID_KEYS = ["transactionId", "transactionID", "transaction_id"]
const MESSAGE_KEYS = ["message", "status_message", "responseMessage"]

export async function requestToPay(input: {
  phone: string
  amount: number
  reference: string
}): Promise<PromptResult> {
  let payload: Payload
  try {
    payload = await call("requestToPay", {
      paymentOption: "mobilemoney",
      ...input,
    })
  } catch (error) {
    console.error("collecto.requestToPay", error)
    return { state: "unknown" }
  }
  const id = read(payload, [...ID_KEYS, "id"])
  // A rejected request answers with transactionId "0" or "null".
  if (id && !["0", "null", "undefined"].includes(id.toLowerCase()))
    return { state: "sent", transactionId: id }
  if (levels(payload).some((level) => level.requestToPay === false))
    return {
      state: "rejected",
      message:
        read(payload, MESSAGE_KEYS) ?? "The payment prompt could not be sent.",
    }
  return { state: "unknown" }
}

const SUCCEEDED = ["PAID", "COMPLETED", "SUCCEEDED"]
const FAILED = [
  "FAILED",
  "DECLINED",
  "REJECTED",
  "CANCELLED",
  "CANCELED",
  "EXPIRED",
  "INSUFFICIENT_FUNDS",
  "WRONG_PIN",
]

/**
 * An acknowledgement that the status call worked is not proof of payment. A
 * bare SUCCESS counts only from a payment-status field, or beside the id asked
 * about.
 */
export function readCollectionStatus(
  payload: Payload,
  transactionId: string
): CollectionStatus {
  const echoed = read(payload, ID_KEYS)
  const explicit = read(payload, [
    "paymentStatus",
    "transactionStatus",
    "payment_status",
    "transaction_status",
  ])
  const nested = levels(payload).find(
    (level) =>
      level !== payload &&
      typeof level.status === "string" &&
      !/^\d+$/.test(level.status.trim())
  )
  const value = (
    explicit ??
    (nested?.status as string | undefined) ??
    (echoed === transactionId ? read(payload, ["status"]) : null) ??
    ""
  )
    .toUpperCase()
    .trim()
    .replace(/[\s-]+/g, "_")
  const otherPayment = echoed !== null && echoed !== transactionId
  const succeeded =
    SUCCEEDED.includes(value) ||
    (["SUCCESS", "SUCCESSFUL"].includes(value) &&
      (explicit !== null || echoed === transactionId))
  const amount = read(payload, ["amount", "transactionAmount"])
  return {
    state: otherPayment
      ? "pending"
      : succeeded
        ? "succeeded"
        : FAILED.includes(value)
          ? "failed"
          : "pending",
    reference: read(payload, [
      "merchantReference",
      "merchant_reference",
      "reference",
    ]),
    amount: amount === null ? null : Number(amount.replace(/,/g, "")),
    message: read(payload, MESSAGE_KEYS),
  }
}

/** Null when Collecto could not be asked. */
export async function readCollection(
  transactionId: string
): Promise<CollectionStatus | null> {
  try {
    const payload = await call("requestToPayStatus", { transactionId })
    return readCollectionStatus(payload, transactionId)
  } catch (error) {
    console.error("collecto.requestToPayStatus", error)
    return null
  }
}
