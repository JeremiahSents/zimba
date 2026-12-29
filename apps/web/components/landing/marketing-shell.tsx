import { cn } from "@workspace/ui/lib/utils"
import { Public_Sans, Roboto } from "next/font/google"
import type { ReactNode } from "react"

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
})

const roboto = Roboto({ subsets: ["latin"], variable: "--font-sans" })

/** The public pages keep their own type and white page; the dashboard does not use either. */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "bg-background font-sans [:root:not(.dark)_&]:[--background:oklch(1_0_0)]",
        roboto.variable,
        publicSans.variable
      )}
    >
      {children}
    </div>
  )
}
