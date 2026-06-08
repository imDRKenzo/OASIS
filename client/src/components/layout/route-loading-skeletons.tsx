import type { ReactNode } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** Accessible shell for route-level Suspense fallbacks */
export function RouteLoadingShell({
  children,
  label = "Loading page",
}: {
  children: ReactNode
  label?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      className="min-h-[min(60vh,720px)] w-full"
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function DashboardLoadingSkeleton() {
  return (
    <div className="page-transition space-y-6 sm:space-y-8">
      <div className="animate-slide-in-up">
        <Skeleton className="h-4 w-full max-w-md rounded-lg" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card
            key={i}
            className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
            style={{ animationDelay: `${i * 70}ms` }}
          >
            <CardContent className="p-4 sm:p-5 lg:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-3">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-9 w-20 max-w-[50%]" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card
            key={i}
            className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
            style={{ animationDelay: `${280 + i * 70}ms` }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-8 w-24 rounded-lg" />
            </CardHeader>
            <CardContent className="pt-2">
              <Skeleton className="h-[200px] w-full rounded-xl sm:h-[220px]" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card
        className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
        style={{ animationDelay: "420ms" }}
      >
        <CardHeader className="flex flex-row items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-16" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-3 flex-1" />
              ))}
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                {Array.from({ length: 5 }).map((_, j) => (
                  <Skeleton key={j} className="h-9 flex-1 rounded-lg" />
                ))}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

type TableLoadingProps = {
  /** Toolbar: description lines + action button placeholders */
  toolbarActions?: number
  filterSlots?: number
  cols: number
  rows: number
  hasAvatars?: boolean
  pagination?: boolean
}

export function TablePageLoadingSkeleton({
  toolbarActions = 3,
  filterSlots = 3,
  cols,
  rows,
  hasAvatars,
  pagination = true,
}: TableLoadingProps) {
  return (
    <div className="page-transition space-y-5 sm:space-y-6">
      <div className="animate-slide-in-up flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xl flex-1 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-[85%] max-w-md" />
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          {Array.from({ length: toolbarActions }).map((_, i) => (
            <Skeleton key={i} className="h-9 flex-1 rounded-xl sm:h-9 sm:w-28 sm:flex-none" />
          ))}
        </div>
      </div>

      <Card
        className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
        style={{ animationDelay: "80ms" }}
      >
        <CardContent className="pt-5 sm:pt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Skeleton className="h-10 w-full flex-1 rounded-xl" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: filterSlots }).map((_, i) => (
                <Skeleton
                  key={i}
                  className={cn(
                    "h-10 rounded-lg",
                    i === 0 ? "w-full sm:w-[180px]" : "w-full sm:w-[140px]"
                  )}
                />
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border/80">
            <div className="bg-muted/50 p-3">
              <div className="flex gap-3">
                {Array.from({ length: cols }).map((_, i) => (
                  <Skeleton key={i} className="h-3 flex-1" />
                ))}
              </div>
            </div>
            {Array.from({ length: rows }).map((_, i) => (
              <div
                key={i}
                className="animate-stagger flex items-center gap-3 border-t border-border/60 p-3"
                style={{ animationDelay: `${120 + i * 45}ms` }}
              >
                {hasAvatars && (
                  <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                )}
                {Array.from({ length: cols - (hasAvatars ? 1 : 0) }).map(
                  (_, j) => (
                    <Skeleton key={j} className="h-5 flex-1 rounded-md" />
                  )
                )}
              </div>
            ))}
          </div>

          {pagination ? (
            <div className="mt-4 flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-36" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-20 rounded-lg" />
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

export function ReportsLoadingSkeleton() {
  return (
    <div className="page-transition space-y-6">
      <div className="animate-slide-in-up space-y-2">
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>

      <div className="animate-stagger" style={{ animationDelay: "60ms" }}>
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>

      <Card
        className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
        style={{ animationDelay: "120ms" }}
      >
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-24" />
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-10 w-full rounded-lg sm:w-[200px]" />
              </div>
            ))}
            <Skeleton className="h-10 w-full rounded-xl sm:w-36" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/** Detail / single-entity pages (inventory item, deployment, person) */
export function DetailPageLoadingSkeleton() {
  return (
    <div className="page-transition space-y-6">
      <div className="animate-slide-in-up space-y-4">
        <Skeleton className="h-4 w-32 rounded-md" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-full max-w-lg rounded-lg" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-xl" />
            <Skeleton className="h-9 w-24 rounded-xl" />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card
            key={i}
            className="animate-stagger rounded-2xl border border-border/60 shadow-sm"
            style={{ animationDelay: `${80 + i * 50}ms` }}
          >
            <CardContent className="space-y-2 pt-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-2xl border border-border/60 shadow-sm">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </CardContent>
      </Card>
    </div>
  )
}
