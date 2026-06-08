"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useTopLoader } from "nextjs-toploader"

/**
 * Finishes the top bar when the App Router route has committed (pathname change).
 * NextTopLoader starts the bar on internal link clicks; this pairs with that so the
 * bar completes after navigation instead of only on history hooks.
 */
export function NavigationProgress() {
  const pathname = usePathname()
  const { done } = useTopLoader()
  const isFirstRoute = useRef(true)

  useEffect(() => {
    if (isFirstRoute.current) {
      isFirstRoute.current = false
      return
    }
    done()
  }, [pathname, done])

  return null
}
