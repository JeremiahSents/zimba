import { toast } from "@workspace/ui/components/sonner"

/** Fetches a PDF and saves it, or says in a toast why it couldn't be made. */
export async function downloadPdf(url: string, name: string) {
  try {
    const response = await fetch(url)
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      toast.error(body?.error ?? "The PDF couldn't be created. Try again.")
      return
    }
    const href = URL.createObjectURL(await response.blob())
    const link = document.createElement("a")
    link.href = href
    link.download = `${name.replace(/[^\w.-]+/g, "-")}.pdf`
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 10_000)
  } catch {
    toast.error("The connection was interrupted. Try again.")
  }
}
