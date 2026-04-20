import type React from "react"
import type { Metadata } from "next"
import { Inter, Spectral } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

const spectral = Spectral({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-spectral",
})

export const metadata: Metadata = {
  title: "Yasir Gangat | Strength & Mobility Coach",
  description:
    "Expert strength and mobility coaching for longevity and performance. Specialized programs for Muslim fathers and high-performers.",
  generator: "v0.app",
  icons: {
    icon: "/images/yasir-favicon.png",
    apple: "/images/yasir-favicon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${spectral.variable} font-sans antialiased`} suppressHydrationWarning>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
