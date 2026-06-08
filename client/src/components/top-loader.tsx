"use client"

import NextTopLoader from "nextjs-toploader"

/**
 * Top progress bar for route transitions. Uses `var(--primary)` so it matches the theme
 * (oklch-based tokens are invalid inside `hsl(...)`).
 */
export function TopLoader() {
  return (
    <NextTopLoader
      color="var(--primary)"
      initialPosition={0.12}
      crawlSpeed={400}
      height={3}
      crawl
      showSpinner={false}
      easing="cubic-bezier(0.22, 1, 0.36, 1)"
      speed={320}
      shadow="0 0 14px color-mix(in oklch, var(--primary) 42%, transparent)"
      zIndex={1600}
      showAtBottom={false}
      showForHashAnchor
    />
  )
}
