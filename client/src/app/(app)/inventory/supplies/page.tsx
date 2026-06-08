"use client"

import { useMemo, useState, useTransition } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Search, Minus, Plus, WifiOff, ClipboardList } from "lucide-react"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { Skeleton } from "@/components/ui/skeleton"
import { classificationsApi, itemsApi } from "@/lib/api-client"
import {
  parseClassification,
  parseItemWithClassification,
  type ItemWithClassification,
} from "@/lib/api-mappers"
import { getApiErrorMessage } from "@/lib/api-error"
import {
  SUPPLIES_CLASSIFICATION_NAME,
  SUPPLIES_LOW_STOCK_THRESHOLD,
  isSuppliesClassificationName,
} from "@/lib/supplies"
import { useAuth } from "@/hooks/use-auth"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { FilterTransitionSurface } from "@/components/filter-transition"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export default function SuppliesPage() {
  const { user } = useAuth()
  const canManage = user?.role === "ADMIN" || user?.role === "STAFF"
  const queryClient = useQueryClient()
  const [isFilterPending, startFilterTransition] = useTransition()
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const debouncedSearch = useDebouncedValue(search, 300)

  const {
    data: classifications = [],
    isSuccess: classificationsReady,
    isLoading: classificationsLoading,
    isError: classificationsError,
  } = useQuery({
    queryKey: ["classifications"],
    queryFn: async () => (await classificationsApi.list()).map(parseClassification),
    enabled: !!user,
  })

  const suppliesClassificationId = useMemo(
    () => classifications.find((c) => isSuppliesClassificationName(c.name))?.id,
    [classifications]
  )

  const listParams = useMemo(() => {
    const params: Record<string, string | number> = {
      page,
      limit: perPage,
      sortBy: "description",
      sortOrder: "asc",
    }
    if (suppliesClassificationId) {
      params.classificationId = suppliesClassificationId
    }
    const q = debouncedSearch.trim()
    if (q) params.search = q
    return params
  }, [page, perPage, debouncedSearch, suppliesClassificationId])

  const {
    data: itemsRes,
    isError,
    isLoading,
    isFetching,
    isPlaceholderData,
  } = useQuery({
    queryKey: ["items", "supplies", listParams],
    queryFn: () => itemsApi.list(listParams),
    enabled: !!user && classificationsReady && !!suppliesClassificationId,
    placeholderData: keepPreviousData,
  })

  const items: ItemWithClassification[] = useMemo(
    () => (itemsRes?.data ?? []).map(parseItemWithClassification),
    [itemsRes]
  )

  const totalPages = itemsRes?.totalPages ?? 1
  const listTransitionActive = (isFetching && isPlaceholderData) || isFilterPending

  const updateQty = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      itemsApi.update(id, { quantity }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["items", "supplies"] })
      await queryClient.invalidateQueries({ queryKey: ["items", "inventory"] })
      await queryClient.invalidateQueries({ queryKey: ["items", "dashboard"] })
      await queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Could not update quantity"))
    },
  })

  const bump = (item: ItemWithClassification, delta: number) => {
    if (!canManage) {
      toast.error("Viewer accounts are read-only")
      return
    }
    const next = Math.max(0, item.quantity + delta)
    if (next === item.quantity) return
    updateQty.mutate({ id: item.id, quantity: next })
  }

  const showInitialSkeleton =
    !!user && (classificationsLoading || (classificationsReady && !!suppliesClassificationId && isLoading && !itemsRes))

  if (showInitialSkeleton) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-72" />
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <Skeleton className="h-10 w-full max-w-md" />
            <div className="space-y-2 rounded-xl border border-border/80 p-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {classificationsError ? (
        <Callout variant="destructive" icon={WifiOff} title="Could not load classifications">
          Check that the API is running and you are signed in, then refresh.
        </Callout>
      ) : null}
      {isError ? (
        <Callout variant="destructive" icon={WifiOff} title="Could not load supplies">
          Check that the API is running and you are signed in, then refresh.
        </Callout>
      ) : null}

      <PageToolbar
        description={`${SUPPLIES_CLASSIFICATION_NAME} stock. Search and adjust quantities with +/−.`}
      />

      {!canManage ? (
        <Callout title="Viewer Mode" className="border-amber-200 bg-amber-50/70 text-amber-950">
          You can view stock levels; only ADMIN or STAFF can change quantities.
        </Callout>
      ) : null}

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by description or article…"
                value={search}
                onChange={(e) => {
                  startFilterTransition(() => {
                    setSearch(e.target.value)
                    setPage(1)
                  })
                }}
                className="pl-9"
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ClipboardList className="h-4 w-4 shrink-0" />
                <span>
                  {itemsRes?.total ?? 0} item{(itemsRes?.total ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
              <Select
                value={perPage.toString()}
                onValueChange={(v) => {
                  if (!v) return
                  startFilterTransition(() => {
                    setPerPage(parseInt(v, 10))
                    setPage(1)
                  })
                }}
              >
                <SelectTrigger className="w-full sm:w-40">
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">Rows</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <SelectValue>{(val: string | null) => val ?? null}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 rows</SelectItem>
                  <SelectItem value="20">20 rows</SelectItem>
                  <SelectItem value="50">50 rows</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <FilterTransitionSurface active={listTransitionActive}>
            <div className="overflow-x-auto rounded-xl border border-border/80">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Description</TableHead>
                    <TableHead>Article</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-center">Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-36 text-center text-muted-foreground">
                        {!suppliesClassificationId ? (
                          <>
                            There is no <strong>{SUPPLIES_CLASSIFICATION_NAME}</strong> classification in
                            your catalog. Create it first, then assign consumable items to it.
                          </>
                        ) : (
                          <>
                            No items in this classification yet. Use{" "}
                            <strong>Add Item</strong> on Inventory and choose{" "}
                            <strong>{SUPPLIES_CLASSIFICATION_NAME}</strong>.
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((item) => {
                      const out = item.quantity <= 0
                      const low = !out && item.quantity <= SUPPLIES_LOW_STOCK_THRESHOLD
                      const busy = updateQty.isPending && updateQty.variables?.id === item.id
                      return (
                        <TableRow key={item.id} className={cn(busy && "opacity-80")}>
                          <TableCell className="max-w-[260px] font-medium">{item.description}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{item.article ?? "—"}</TableCell>
                          <TableCell className="text-sm">{item.unitOfMeasure}</TableCell>
                          <TableCell className="max-w-[160px] truncate text-sm text-muted-foreground">
                            {item.location}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 shrink-0"
                                disabled={!canManage || item.quantity <= 0 || busy}
                                aria-label="Decrease quantity"
                                onClick={() => bump(item, -1)}
                              >
                                <Minus className="h-4 w-4" />
                              </Button>
                              <span className="min-w-[2.5rem] text-center text-sm font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 shrink-0"
                                disabled={!canManage || busy}
                                aria-label="Increase quantity"
                                onClick={() => bump(item, 1)}
                              >
                                <Plus className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            {out ? (
                              <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-800">
                                Out of stock
                              </Badge>
                            ) : low ? (
                              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">
                                Low stock (≤{SUPPLIES_LOW_STOCK_THRESHOLD})
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-800">
                                In stock
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {format(item.updatedAt, "MMM d, yyyy")}
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 ? (
              <div className="mt-4 flex flex-col items-center gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-between">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => startFilterTransition(() => setPage((p) => Math.max(1, p - 1)))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => startFilterTransition(() => setPage((p) => p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </FilterTransitionSurface>
        </CardContent>
      </Card>
    </div>
  )
}
