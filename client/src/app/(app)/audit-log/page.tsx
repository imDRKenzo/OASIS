"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { format, subDays } from "date-fns"
import {
  AlertCircle,
  FileClock,
  Filter,
  RefreshCw,
  RotateCcw,
  Shield,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { Callout } from "@/components/ui/callout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { EmptyState } from "@/components/ui/empty-state"
import { cn } from "@/lib/utils"
import { formatPH } from "@/lib/date"
import { auditLogsApi, type AuditLogRowDto } from "@/lib/api-client"
import { useAuth } from "@/hooks/use-auth"
import { FilterTransitionSurface } from "@/components/filter-transition"

const ALL_ACTIONS = "_all"
const DATE_SCOPE_ALL = "all"
const DATE_SCOPE_CUSTOM = "custom"

function localYmdStartToIso(ymd: string): string {
  const [y, m, d] = ymd.split("-").map((x) => Number.parseInt(x, 10))
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString()
}

function localYmdEndToIso(ymd: string): string {
  const [y, m, d] = ymd.split("-").map((x) => Number.parseInt(x, 10))
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString()
}

/** Suggested range when switching to custom (local calendar dates). */
function suggestedCustomRange() {
  const to = format(new Date(), "yyyy-MM-dd")
  const from = format(subDays(new Date(), 14), "yyyy-MM-dd")
  return { from, to }
}

export default function AuditLogPage() {
  const { user, isLoading: authLoading } = useAuth()
  const isAdmin = user?.role === "ADMIN"
  const [filterTransition, startFilterTransition] = useTransition()

  const [draftDateScope, setDraftDateScope] = useState<string>(DATE_SCOPE_ALL)
  const [draftFrom, setDraftFrom] = useState(() => suggestedCustomRange().from)
  const [draftTo, setDraftTo] = useState(() => suggestedCustomRange().to)
  const [draftAction, setDraftAction] = useState<string>(ALL_ACTIONS)

  const [appliedDateScope, setAppliedDateScope] = useState<string>(DATE_SCOPE_ALL)
  const [appliedFrom, setAppliedFrom] = useState("")
  const [appliedTo, setAppliedTo] = useState("")
  const [appliedAction, setAppliedAction] = useState<string>(ALL_ACTIONS)

  const metaQuery = useQuery({
    queryKey: ["audit-log-meta"],
    queryFn: () => auditLogsApi.metaActions(),
    enabled: isAdmin,
    staleTime: 60_000,
  })

  const actionLabelByValue = useMemo(() => {
    const m = new Map<string, string>()
    for (const a of metaQuery.data?.actions ?? []) {
      m.set(a.value, a.label)
    }
    return m
  }, [metaQuery.data?.actions])

  const listQuery = useInfiniteQuery({
    queryKey: [
      "audit-logs",
      appliedDateScope,
      appliedDateScope === DATE_SCOPE_CUSTOM ? appliedFrom : "",
      appliedDateScope === DATE_SCOPE_CUSTOM ? appliedTo : "",
      appliedAction,
    ],
    enabled: isAdmin,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params: Parameters<typeof auditLogsApi.list>[0] = {
        limit: 50,
        cursor: pageParam,
      }
      if (appliedDateScope === DATE_SCOPE_CUSTOM) {
        if (appliedFrom.trim()) params.from = localYmdStartToIso(appliedFrom.trim())
        if (appliedTo.trim()) params.to = localYmdEndToIso(appliedTo.trim())
      }
      if (appliedAction !== ALL_ACTIONS) params.action = appliedAction
      return auditLogsApi.list(params)
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const rows: AuditLogRowDto[] = useMemo(
    () => listQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [listQuery.data?.pages]
  )

  const hasNonDefaultApplied =
    appliedDateScope !== DATE_SCOPE_ALL || appliedAction !== ALL_ACTIONS

  const hasPendingDraftChanges =
    draftDateScope !== appliedDateScope ||
    draftAction !== appliedAction ||
    (draftDateScope === DATE_SCOPE_CUSTOM &&
      (draftFrom !== appliedFrom || draftTo !== appliedTo))

  const applyFilters = () => {
    if (draftDateScope === DATE_SCOPE_CUSTOM && draftFrom && draftTo && draftFrom > draftTo) {
      toast.error("From date must be on or before To.")
      return
    }
    startFilterTransition(() => {
      setAppliedDateScope(draftDateScope)
      setAppliedFrom(draftDateScope === DATE_SCOPE_CUSTOM ? draftFrom : "")
      setAppliedTo(draftDateScope === DATE_SCOPE_CUSTOM ? draftTo : "")
      setAppliedAction(draftAction)
    })
  }

  const resetFilters = () => {
    startFilterTransition(() => {
      const r = suggestedCustomRange()
      setDraftDateScope(DATE_SCOPE_ALL)
      setDraftFrom(r.from)
      setDraftTo(r.to)
      setDraftAction(ALL_ACTIONS)
      setAppliedDateScope(DATE_SCOPE_ALL)
      setAppliedFrom("")
      setAppliedTo("")
      setAppliedAction(ALL_ACTIONS)
    })
  }

  const listBusy =
    filterTransition ||
    (listQuery.isFetching && (listQuery.isPending || !!listQuery.data))

  if (authLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-36 rounded-md" />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-2 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full rounded-lg" />
            ))}
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <Callout
          icon={Shield}
          title="Access restricted"
          className="border-border/80 bg-muted/20 text-foreground"
        >
          The Audit Log is available only to <strong className="font-semibold text-foreground">Admin</strong>{" "}
          accounts. Contact your system administrator if you need access.
        </Callout>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center text-sm text-muted-foreground">
            <p>You can continue using the rest of the application from the dashboard.</p>
            <Link href="/dashboard" className={cn(buttonVariants({ variant: "default" }), "rounded-xl")}>
              Go to Dashboard
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageToolbar description="Who changed what and when (Philippine time). Filter, apply, and load more.">
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full sm:w-auto"
          onClick={() => {
            void listQuery.refetch()
            void metaQuery.refetch()
          }}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </PageToolbar>

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="space-y-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={draftDateScope}
              onValueChange={(v) => {
                const mode = v === DATE_SCOPE_CUSTOM ? DATE_SCOPE_CUSTOM : DATE_SCOPE_ALL
                setDraftDateScope(mode)
                if (mode === DATE_SCOPE_CUSTOM) {
                  const r = suggestedCustomRange()
                  setDraftFrom((f) => f || r.from)
                  setDraftTo((t) => t || r.to)
                }
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-auto">
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Dates</span>
                <span className="shrink-0 text-muted-foreground/30">·</span>
                <SelectValue placeholder="All time">
                  {(val: string | null) =>
                    val === DATE_SCOPE_CUSTOM ? "Custom range" : "All time"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value={DATE_SCOPE_ALL}>All time</SelectItem>
                <SelectItem value={DATE_SCOPE_CUSTOM}>Custom range</SelectItem>
              </SelectContent>
            </Select>

            {draftDateScope === DATE_SCOPE_CUSTOM ? (
              <>
                <div className="flex h-9 w-full items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm shadow-sm sm:w-auto">
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">From</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <input
                    type="date"
                    value={draftFrom}
                    onChange={(e) => setDraftFrom(e.target.value)}
                    className="min-w-0 w-full bg-transparent text-sm outline-none"
                  />
                </div>
                <div className="flex h-9 w-full items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm shadow-sm sm:w-auto">
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">To</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <input
                    type="date"
                    value={draftTo}
                    onChange={(e) => setDraftTo(e.target.value)}
                    className="min-w-0 w-full bg-transparent text-sm outline-none"
                  />
                </div>
              </>
            ) : null}

            <Select
              value={draftAction}
              onValueChange={(v) => setDraftAction(v ?? ALL_ACTIONS)}
            >
              <SelectTrigger className="h-9 w-full sm:w-auto">
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Action</span>
                <span className="shrink-0 text-muted-foreground/30">·</span>
                <SelectValue placeholder="All actions">
                  {(v: string | null) => {
                    if (!v || v === ALL_ACTIONS) return "All actions"
                    return actionLabelByValue.get(v) ?? v
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value={ALL_ACTIONS}>All actions</SelectItem>
                {(metaQuery.data?.actions ?? []).map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(hasNonDefaultApplied || hasPendingDraftChanges) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}

            <Button
              type="button"
              className="ml-auto h-9 w-full bg-primary hover:bg-primary/90 sm:w-auto"
              onClick={applyFilters}
              disabled={!hasPendingDraftChanges && !listQuery.isError}
            >
              <Filter className="mr-2 h-4 w-4" />
              Apply filters
            </Button>
          </div>

          {draftDateScope === DATE_SCOPE_CUSTOM ? (
            <p className="text-xs text-muted-foreground">
              Pick From and To, then Apply filters. Dates use your browser&apos;s local calendar day boundaries.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardHeader className="border-b border-border/60 pb-3">
          <CardTitle className="text-base">Activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          {listQuery.isError ? (
            <Callout
              variant="destructive"
              icon={AlertCircle}
              title="Could not load audit log"
              className="rounded-xl"
            >
              {(listQuery.error as Error)?.message ?? "Check your connection and try Refresh."}
            </Callout>
          ) : null}

          {listQuery.isPending && !listQuery.data ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full rounded-lg" />
              ))}
            </div>
          ) : listQuery.isError ? null : rows.length === 0 ? (
            <EmptyState
              icon={FileClock}
              title="No entries yet"
              description="Nothing matches the current filters, or no actions have been logged yet. Try clearing the action filter, or switch Dates to All time."
              action={
                hasNonDefaultApplied ? (
                  <Button type="button" variant="outline" size="sm" className="h-9 gap-2" onClick={resetFilters}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset filters
                  </Button>
                ) : null
              }
            />
          ) : (
            <FilterTransitionSurface active={listBusy}>
              <div className="overflow-x-auto rounded-xl border border-border/80">
                <Table className="min-w-[720px]">
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="whitespace-nowrap">Time (PHT)</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead className="min-w-[240px]">Summary</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="whitespace-nowrap align-top text-xs text-muted-foreground">
                          {formatPH(r.createdAt, "yyyy-MM-dd HH:mm")}
                        </TableCell>
                        <TableCell className="align-top text-sm">
                          {r.actorUserId ? (
                            <>
                              {r.actorName}{" "}
                              <span className="text-muted-foreground">(@{r.actorUsername})</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">@{r.actorUsername}</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-sm text-muted-foreground">
                          {actionLabelByValue.get(r.action) ?? r.action}
                        </TableCell>
                        <TableCell className="max-w-xl align-top text-sm leading-snug">{r.summary}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </FilterTransitionSurface>
          )}

          {listQuery.hasNextPage && !listQuery.isError ? (
            <Button
              type="button"
              variant="outline"
              className="h-9"
              disabled={listQuery.isFetchingNextPage}
              onClick={() => listQuery.fetchNextPage().catch(() => toast.error("Could not load more"))}
            >
              {listQuery.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
