import type { Metadata, Viewport } from "next"
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
import { ClerkProvider } from "@clerk/nextjs"

import QueryProvider from "@/components/providers/query-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "A-GPT",
    template: "%s | A-GPT",
  },
  description: "A-GPT — AI chat assistant powered by Google Gemini",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
}

/** Normalizes Clerk redirect/route env values so stray quotes or backslashes cannot break `new URL()`. */
function sanitizeClerkUrl(value: string | undefined, fallback: string): string {
  const cleaned = value
    ?.trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/\\+$/g, "")
  if (!cleaned) {
    return fallback
  }

  try {
    if (cleaned.startsWith("/") && !cleaned.startsWith("//")) {
      new URL(cleaned, "https://example.com")
      return cleaned
    }
    return new URL(cleaned).toString()
  } catch {
    return fallback
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const signInUrl = sanitizeClerkUrl(
    process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL,
    "/sign-in"
  )
  const signInFallbackRedirectUrl = sanitizeClerkUrl(
    process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL,
    "/"
  )
  const signUpFallbackRedirectUrl = sanitizeClerkUrl(
    process.env.NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL,
    "/"
  )

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable
      )}
    >
      <body>
        <ClerkProvider
          signInUrl={signInUrl}
          signInFallbackRedirectUrl={signInFallbackRedirectUrl}
          signUpFallbackRedirectUrl={signUpFallbackRedirectUrl}
        >
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              {children}
              <Toaster richColors position="top-right" />
            </ThemeProvider>
          </QueryProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
