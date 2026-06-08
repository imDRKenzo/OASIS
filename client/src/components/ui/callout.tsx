import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"

type CalloutProps = {
  variant?: "destructive" | "warning" | "info"
  icon?: LucideIcon
  title?: string
  children: ReactNode
  className?: string
}

const variantStyles = {
  destructive:
    "border-rose-200/80 bg-rose-50/90 text-rose-950 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-50",
  warning:
    "border-amber-200/80 bg-amber-50/90 text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/25 dark:text-amber-50",
  info: "border-border bg-muted/50 text-foreground",
}

export function Callout({
  variant = "info",
  icon: Icon,
  title,
  children,
  className,
}: CalloutProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed shadow-sm",
        variantStyles[variant],
        className
      )}
    >
      {Icon ? (
        <Icon
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            variant === "destructive" && "text-rose-600 dark:text-rose-400",
            variant === "warning" && "text-amber-600 dark:text-amber-400"
          )}
          aria-hidden
        />
      ) : null}
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? (
          <p className="font-semibold tracking-tight">{title}</p>
        ) : null}
        <div className="text-[13px] opacity-95">{children}</div>
      </div>
    </div>
  )
}
