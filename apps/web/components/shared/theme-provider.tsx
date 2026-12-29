"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"
import type * as React from "react"

/**
 * The script that applies the saved theme only has work to do in the server's
 * HTML. React warns about any script it creates in the browser, which happens
 * when a failed page is rebuilt there, so there it is marked as plain data.
 */
const scriptProps =
  typeof window === "undefined" ? undefined : { type: "application/json" }

function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      // Left off deliberately: the app has only ever been designed and reviewed
      // in light, so following the OS would flip every existing user to a theme
      // nobody has walked yet. Dark is opt-in via the shortcut until then.
      enableSystem={false}
      disableTransitionOnChange
      scriptProps={scriptProps}
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}

export { ThemeProvider }
