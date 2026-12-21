import { ApplicationError, deleteOwnAccountUseCase } from "@workspace/api"
import { after } from "next/server"
import { UTApi } from "uploadthing/server"
import { mobileSession } from "@/core/auth/mobile-session"
import { env } from "@/core/shared/env"

/** The signed-in person permanently deletes their own account. */
export async function DELETE(request: Request) {
  const session = await mobileSession(request)
  if (!session) return new Response(null, { status: 401 })
  try {
    const { fileKeys } = await deleteOwnAccountUseCase({
      userId: session.user.id,
    })
    if (fileKeys.length)
      after(() =>
        new UTApi({ token: env.UPLOADTHING_TOKEN }).deleteFiles(fileKeys)
      )
    return new Response(null, { status: 204 })
  } catch (error) {
    if (error instanceof ApplicationError && error.code === "CONFLICT")
      return Response.json({ error: error.message }, { status: 409 })
    return new Response(null, { status: 500 })
  }
}
