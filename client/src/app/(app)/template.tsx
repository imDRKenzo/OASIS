"use client"

import type { ReactNode } from "react"

/**
 * Remounts on navigation — adds a short fade/slide when real page content appears
 * (after route loading.tsx resolves). Respects reduced motion.
 */
export default function AppSectionTemplate({ children }: { children: ReactNode }) {
  return <div className="animate-page-enter">{children}</div>
}
