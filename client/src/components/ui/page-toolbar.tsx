import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type PageToolbarProps = {
  description?: string
  className?: string
  children?: ReactNode
}

/**
 * Page subtitle + primary actions. Page title lives in the shell header — avoid duplicating H1.
 */
export function PageToolbar({ description, className, children }: PageToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      {description ? (
        <p className="max-w-2xl text-[15px] leading-6 text-muted-foreground">
          {description}
        </p>
      ) : (
        <div />
      )}
      {children ? (
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">{children}</div>
      ) : null}
    </div>
  )
}
