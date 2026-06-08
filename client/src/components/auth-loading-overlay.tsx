"use client"

import * as React from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

interface AuthLoadingOverlayProps {
  isVisible: boolean
  message?: string
  minDisplayDuration?: number
  className?: string
}

export function AuthLoadingOverlay({
  isVisible,
  message = "Signing in...",
  minDisplayDuration = 1500,
  className,
}: AuthLoadingOverlayProps) {
  const [shouldRender, setShouldRender] = React.useState(isVisible)
  const [isAnimating, setIsAnimating] = React.useState(isVisible)
  const visibleStartTimeRef = React.useRef<number | null>(null)
  const hideTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  React.useEffect(() => {
    if (isVisible) {
      visibleStartTimeRef.current = Date.now()
      setShouldRender(true)
      const timer = setTimeout(() => setIsAnimating(true), 10)

      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current)
        hideTimeoutRef.current = null
      }

      return () => clearTimeout(timer)
    } else {
      const elapsed = visibleStartTimeRef.current
        ? Date.now() - visibleStartTimeRef.current
        : 0

      const remainingTime = Math.max(0, minDisplayDuration - elapsed)

      setIsAnimating(false)

      hideTimeoutRef.current = setTimeout(() => {
        setShouldRender(false)
        visibleStartTimeRef.current = null
        hideTimeoutRef.current = null
      }, remainingTime + 300)

      return () => {
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current)
          hideTimeoutRef.current = null
        }
      }
    }
  }, [isVisible, minDisplayDuration])

  if (!shouldRender) return null

  return (
    <div
      className={cn(
        "fixed inset-0 z-9999 flex items-center justify-center bg-white backdrop-blur-sm dark:bg-slate-950/95",
        "transition-opacity duration-300 ease-in-out",
        isAnimating ? "opacity-100" : "opacity-0",
        className
      )}
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center justify-center gap-5">
        <div className="relative flex items-center justify-center">
          <div
            className="absolute h-24 w-24 animate-ping rounded-full bg-blue-100/60 sm:h-28 sm:w-28"
            style={{ animationDuration: "1.5s" }}
          />
          <Image
            src="/images/Department_of_Information_and_Communications_Technology_(DICT)_-_Seal_only.svg"
            alt="DICT Logo"
            width={96}
            height={96}
            className="relative h-20 w-20 animate-pulse sm:h-24 sm:w-24"
            style={{ animationDuration: "1.5s" }}
            priority
          />
        </div>
        {message && (
          <p className="animate-pulse text-sm font-medium text-muted-foreground sm:text-base">
            {message}
          </p>
        )}
      </div>
    </div>
  )
}
