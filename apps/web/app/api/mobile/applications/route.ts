import { ApplicationError } from "@workspace/api"
import { submitApplication } from "@/core/organizations/submit-application"

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return new Response(null, { status: 415 })
  const input = await request.json().catch(() => null)
  if (!input) return new Response(null, { status: 400 })
  try {
    await submitApplication(input)
    return new Response(null, { status: 201 })
  } catch (error) {
    if (error instanceof ApplicationError) {
      if (error.code === "CONFLICT")
        return Response.json({ error: error.message }, { status: 409 })
      if (error.code === "VALIDATION_FAILED")
        return Response.json(
          { error: "Check your details and try again." },
          { status: 400 }
        )
    }
    return new Response(null, { status: 500 })
  }
}
