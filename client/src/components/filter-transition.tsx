"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type FilterTransitionSurfaceProps = {
  /**
   * When true, softly dims content during a refetch (placeholder data) or a
   * concurrent React transition (client-side filter recompute).
   */
  active?: boolean
  className?: string
  children: React.ReactNode
}

export function FilterTransitionSurface({
  active = false,
  className,
  children,
}: FilterTransitionSurfaceProps) {
  return (
    <div
      className={cn(
        "motion-safe:transition-[opacity,filter] motion-safe:duration-300 motion-safe:ease-out",
        active && "pointer-events-none opacity-[0.88] saturate-[0.92]",
        className
      )}
      aria-busy={active ? "true" : undefined}
    >
      {children}
    </div>
  )
}
