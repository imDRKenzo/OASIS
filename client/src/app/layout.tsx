import type { Metadata } from "next"
import { Roboto, Roboto_Condensed } from "next/font/google"
import "./globals.css"
import { Providers } from "./providers"

const roboto = Roboto({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
})

const robotoCondensed = Roboto_Condensed({
  variable: "--font-brand",
  subsets: ["latin"],
  weight: ["700"],
})

export const metadata: Metadata = {
  title: {
    default: "DICT OASIS",
    template: "%s | DICT OASIS",
  },
  description:
    "Office Asset Services Inventory System (DICT OASIS) for DICT Nueva Vizcaya Provincial Office (NVPO).",
  icons: {
    icon: "/DICT_logo.ico",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${roboto.variable} ${robotoCondensed.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
