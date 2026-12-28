import {
  ApplicationError,
  changeMobileExpenseUseCase,
  recordUploadedFileUseCase,
  requireExpenseWriter,
  resolveWorkspace,
} from "@workspace/api"
import { after } from "next/server"
import { UTApi, UTFile } from "uploadthing/server"
import { mobileSession } from "@/core/auth/mobile-session"
import {
  generateDocumentsInBackground,
  mobileDocument,
} from "@/core/documents/service"
import { env } from "@/core/shared/env"
import { handleActionError } from "@/core/shared/handle-action-error"
import { lockedResponse } from "@/core/shared/locked-response"

async function handle(request: Request) {
  try {
    const session = await mobileSession(request)
    if (!session) return new Response(null, { status: 401 })
    const params = new URL(request.url).searchParams
    const slug = params.get("slug")
    if (!slug) return new Response(null, { status: 400 })
    const ctx = await resolveWorkspace(session.user.id, slug)
    if (request.method === "GET") {
      const pdf = await mobileDocument(
        ctx,
        params.get("id") ?? "",
        params.get("type") === "voucher"
      )
      if (!pdf) return new Response(null, { status: 404 })
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
        },
      })
    }
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      requireExpenseWriter(ctx)
      const form = await request.formData()
      const photo = form.get("photo")
      if (!(photo instanceof File) || photo.size > 4194304 || !photo.size)
        return Response.json(
          { error: "Choose a photo up to 4 MB." },
          { status: 400 }
        )
      const bytes = new Uint8Array(await photo.arrayBuffer())
      const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      const png =
        bytes[0] === 137 &&
        bytes[1] === 80 &&
        bytes[2] === 78 &&
        bytes[3] === 71
      if (!jpg && !png)
        return Response.json(
          { error: "Choose a JPEG or PNG receipt." },
          { status: 400 }
        )
      const upload = await new UTApi({
        token: env.UPLOADTHING_TOKEN,
      }).uploadFiles(
        new UTFile([bytes], jpg ? "receipt.jpg" : "receipt.png", {
          type: jpg ? "image/jpeg" : "image/png",
        })
      )
      if (!upload.data) {
        handleActionError(upload.error, "mobile.expenses.upload")
        // The app only shows the reason for a 400. The photo is optional, so
        // storage being down or full should not stop the expense.
        return Response.json(
          {
            error:
              "Couldn’t upload the receipt photo. Remove the photo to save the expense without it.",
          },
          { status: 400 }
        )
      }
      const file = await recordUploadedFileUseCase(ctx, {
        key: upload.data.key,
        url: upload.data.ufsUrl,
        filename: upload.data.name,
        contentType: upload.data.type,
        sizeBytes: upload.data.size,
        purpose: "expense_receipt",
      })
      if (!file) throw new Error("Uploaded file metadata could not be saved.")
      return Response.json({ id: file.id })
    }
    const saved = await changeMobileExpenseUseCase(
      ctx,
      await request.json().catch(() => null)
    )
    if (saved.batch || saved.receiptId || saved.paymentId)
      after(async () => {
        for (const row of saved.batch ?? [saved])
          await generateDocumentsInBackground({
            ctx,
            receiptId: row.receiptId,
            paymentId: row.paymentId,
            force: true,
          })
      })
    return Response.json({ id: saved.id })
  } catch (error) {
    const locked = lockedResponse(error)
    if (locked) return locked
    if (error instanceof ApplicationError) {
      if (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        return new Response(null, { status: 403 })
      if (error.code === "VALIDATION_FAILED" || error.code === "CONFLICT")
        return Response.json({ error: error.message }, { status: 400 })
    }
    handleActionError(error, "mobile.expenses")
    return new Response(null, { status: 500 })
  }
}

export { handle as GET, handle as POST }
