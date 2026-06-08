"use client"

import { useState, useMemo, useEffect, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import {
  ArrowLeftRight,
  Search,
  Eye,
  RotateCcw,
  WifiOff,
  ChevronsUpDown,
  ChevronUp,
  ChevronDown,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { StatusBadge } from "@/components/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { deploymentsApi, classificationsApi, photosApi } from "@/lib/api-client"
import {
  parseDeploymentFull,
  parseClassification,
  type DeploymentWithRelations,
} from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"
import { getApiErrorMessage } from "@/lib/api-error"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { FilterTransitionSurface } from "@/components/filter-transition"

/** Sort keys align with list columns (subset of New Deployment form fields). */
type SortField =
  | "deploymentDate"
  | "expectedReturnAt"
  | "deploymentLocation"
  | "issuedTo"
  | "issuedBy"
  | "accountablePerson"
type SortDir = "asc" | "desc"

function compareExpectedReturnAtAsc(
  a: DeploymentWithRelations,
  b: DeploymentWithRelations
): number {
  const ta = a.expectedReturnAt?.getTime()
  const tb = b.expectedReturnAt?.getTime()
  if (ta == null && tb == null) return 0
  if (ta == null) return 1
  if (tb == null) return -1
  return ta - tb
}

function ExpectedReturnCell({ dep }: { dep: DeploymentWithRelations }) {
  if (!dep.expectedReturnAt) {
    if (dep.issuanceStatus === "DONATED" || dep.issuanceStatus === "TRANSFERRED") {
      return <span className="text-slate-400">—</span>
    }
    if (dep.issuanceStatus === "BORROWED") {
      return (
        <span
          className="text-xs font-medium text-amber-700"
          title="Borrowed deployments should record an expected return date"
        >
          Not set
        </span>
      )
    }
    return <span className="text-slate-400">—</span>
  }
  const overdue = dep.status === "OVERDUE"
  return (
    <span
      className={
        overdue
          ? "font-semibold text-red-700"
          : "text-slate-800"
      }
    >
      {format(dep.expectedReturnAt, "MMM dd, yyyy")}
    </span>
  )
}

function DeploymentSortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField
  sortField: SortField
  sortDir: SortDir
}) {
  if (sortField !== field) {
    return (
      <ChevronsUpDown className="ml-1 inline h-3.5 w-3.5 text-slate-400" />
    )
  }
  return sortDir === "asc" ? (
    <ChevronUp className="ml-1 inline h-3.5 w-3.5" />
  ) : (
    <ChevronDown className="ml-1 inline h-3.5 w-3.5" />
  )
}

export default function DeploymentHistoryPage() {
  const { user } = useAuth()
  const canManageAssets = user?.role === "ADMIN" || user?.role === "STAFF"
  const queryClient = useQueryClient()
  const [isFilterPending, startFilterTransition] = useTransition()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const { data: deploymentsRaw = [], isError, isLoading: deploymentsLoading } = useQuery({
    queryKey: ["deployments"],
    queryFn: async () => {
      const rows = await deploymentsApi.list()
      return rows.map(parseDeploymentFull)
    },
    enabled: !!user,
  })

  const { data: classifications = [], isLoading: classificationsLoading } = useQuery({
    queryKey: ["classifications"],
    queryFn: async () => (await classificationsApi.list()).map(parseClassification),
    enabled: !!user,
  })

  const [search, setSearch] = useState("")
  const [classificationFilter, setClassificationFilter] = useState("all")
  const [sortField, setSortField] = useState<SortField>("deploymentDate")
  const [sortDir, setSortDir] = useState<SortDir>("desc")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [returnDep, setReturnDep] = useState<DeploymentWithRelations | null>(
    null
  )
  const [returnDate, setReturnDate] = useState(
    () => new Date().toISOString().split("T")[0]
  )
  const [returnRemarks, setReturnRemarks] = useState("")
  const [returnPhotoFiles, setReturnPhotoFiles] = useState<File[]>([])
  const [returnPhotoInputKey, setReturnPhotoInputKey] = useState(0)
  const [isConfirmingReturn, setIsConfirmingReturn] = useState(false)
  const debouncedSearch = useDebouncedValue(search, 300)

  const statusFilter = useMemo(() => {
    const raw = searchParams.get("status")
    const allowed = ["OVERDUE", "BORROWED", "DONATED", "TRANSFERRED", "RETURNED"]
    if (!raw || raw === "all") return "all"
    if (allowed.includes(raw)) return raw
    return "all"
  }, [searchParams])

  /** When set (e.g. `?dueSoon=7`), filter to open borrowals due within N days (matches notification digest). */
  const dueSoonDays = useMemo(() => {
    const raw = searchParams.get("dueSoon")
    if (!raw) return null
    const n = parseInt(raw, 10)
    if (!Number.isFinite(n) || n <= 0) return null
    return n
  }, [searchParams])

  useEffect(() => {
    const id = setTimeout(() => setPage(1), 0)
    return () => clearTimeout(id)
  }, [statusFilter, classificationFilter, debouncedSearch, dueSoonDays])

  const isPageLoading = deploymentsLoading || classificationsLoading

  const filtered = useMemo(() => {
    let result = [...deploymentsRaw]
    if (debouncedSearch) {
      const s = debouncedSearch.toLowerCase()
      result = result.filter((d) => {
        const item = d.item
        const person = d.accountablePerson
        return (
          (item?.description.toLowerCase().includes(s) ?? false) ||
          d.issuedTo.toLowerCase().includes(s) ||
          d.deploymentLocation.toLowerCase().includes(s) ||
          (person?.name.toLowerCase().includes(s) ?? false)
        )
      })
    }
    if (dueSoonDays !== null) {
      const t = Date.now()
      const end = t + dueSoonDays * 86400000
      result = result.filter((d) => {
        if (d.dateReturned) return false
        if (d.status === "RETURNED" || d.status === "OVERDUE") return false
        if (d.issuanceStatus !== "BORROWED") {
          return false
        }
        const exp = d.expectedReturnAt
        if (!exp) return false
        const ms = exp.getTime()
        return ms >= t && ms <= end
      })
    }
    if (statusFilter !== "all") {
      result = result.filter((d) => d.status === statusFilter)
    }
    if (classificationFilter !== "all") {
      result = result.filter((d) => d.item?.classificationId === classificationFilter)
    }
    result.sort((a, b) => {
      let cmp = 0
      if (sortField === "deploymentDate") {
        cmp = a.deploymentDate.getTime() - b.deploymentDate.getTime()
      } else if (sortField === "expectedReturnAt") {
        cmp = compareExpectedReturnAtAsc(a, b)
      } else if (sortField === "deploymentLocation") {
        cmp = a.deploymentLocation.localeCompare(b.deploymentLocation)
      } else if (sortField === "issuedTo") {
        cmp = a.issuedTo.localeCompare(b.issuedTo)
      } else if (sortField === "issuedBy") {
        cmp = (a.issuedBy ?? "").localeCompare(b.issuedBy ?? "")
      } else if (sortField === "accountablePerson") {
        cmp = (a.accountablePerson?.name ?? "").localeCompare(b.accountablePerson?.name ?? "")
      }
      return sortDir === "asc" ? cmp : -cmp
    })
    return result
  }, [
    deploymentsRaw,
    debouncedSearch,
    dueSoonDays,
    statusFilter,
    classificationFilter,
    sortField,
    sortDir,
  ])

  const totalPages = Math.ceil(filtered.length / perPage) || 1
  const paginated = filtered.slice((page - 1) * perPage, page * perPage)

  const toggleSort = (field: SortField) => {
    startFilterTransition(() => {
      if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc")
      else {
        setSortField(field)
        setSortDir(field === "deploymentDate" ? "desc" : "asc")
      }
    })
  }

  const confirmReturn = async () => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (!returnDep) return
    if (!returnRemarks.trim()) {
      toast.error("Remarks are required")
      return
    }
    if (returnPhotoFiles.length === 0) {
      toast.error("Add at least one return photo")
      return
    }
    try {
      setIsConfirmingReturn(true)
      await deploymentsApi.update(returnDep.id, {
        dateReturned: new Date(returnDate).toISOString(),
        status: "RETURNED",
        remarks: returnRemarks.trim(),
      })
      try {
        await photosApi.upload({
          deploymentId: returnDep.id,
          itemId: returnDep.itemId,
          photoType: "RETURN",
          files: returnPhotoFiles,
        })
      } catch (uploadErr) {
        toast.error(
          getApiErrorMessage(uploadErr, "Return was recorded but photos failed to upload")
        )
      }
      await queryClient.invalidateQueries({ queryKey: ["deployments"] })
      await queryClient.invalidateQueries({ queryKey: ["deployments", returnDep.id] })
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      await queryClient.invalidateQueries({ queryKey: ["items", "dashboard"] })
      await queryClient.invalidateQueries({ queryKey: ["notifications"] })
      toast.success("Item marked as returned")
      setReturnDep(null)
      setReturnRemarks("")
      setReturnPhotoFiles([])
      setReturnPhotoInputKey((k) => k + 1)
    } catch {
      toast.error("Failed to update deployment")
    } finally {
      setIsConfirmingReturn(false)
    }
  }

  if (isPageLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-80" />
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-full sm:w-40" />
              <Skeleton className="h-10 w-full sm:w-44" />
            </div>
            <div className="space-y-2 rounded-xl border border-border/80 p-3">
              {Array.from({ length: 8 }).map((_, i) => (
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
      {isError ? (
        <Callout variant="destructive" icon={WifiOff} title="Could not load deployments">
          Ensure the API is running and you are signed in, then refresh the page.
        </Callout>
      ) : null}
      {!canManageAssets ? (
        <Callout title="Viewer Mode" className="border-[#bfdbfe] bg-[#eaf2ff] text-[#1e3a8a]">
          You have read-only access. Returning deployments is disabled.
        </Callout>
      ) : null}

      <PageToolbar description="Issuances and returns. Filter and sort; open a row for the full record." />

      {dueSoonDays !== null ? (
        <Callout title="Due within window" className="border-amber-200/80 bg-amber-50/50 text-amber-950">
          Showing open <strong>borrowed</strong> deployments whose expected return falls within the next{" "}
          <strong>{dueSoonDays}</strong> day{dueSoonDays === 1 ? "" : "s"} (same basis as the due-soon notification digest).
        </Callout>
      ) : null}

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by item, person, location..."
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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  if (!v) return
                  startFilterTransition(() => {
                    const params = new URLSearchParams(searchParams.toString())
                    if (v === "all") params.delete("status")
                    else params.set("status", v)
                    const qs = params.toString()
                    router.replace(qs ? `${pathname}?${qs}` : pathname)
                    setPage(1)
                  })
                }}
              >
                <SelectTrigger className="w-full sm:w-auto">
                  <span className="text-xs font-semibold text-muted-foreground shrink-0">Status</span>
                  <span className="text-muted-foreground/30 shrink-0">·</span>
                  <SelectValue placeholder="All">{(v: string | null) => { const m: Record<string,string> = { all:"All", BORROWED:"Borrowed", DONATED:"Donated", TRANSFERRED:"Transferred", RETURNED:"Returned", OVERDUE:"Overdue" }; return v ? (m[v] ?? v) : null; }}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="BORROWED">Borrowed</SelectItem>
                  <SelectItem value="DONATED">Donated</SelectItem>
                  <SelectItem value="TRANSFERRED">Transferred</SelectItem>
                  <SelectItem value="RETURNED">Returned</SelectItem>
                  <SelectItem value="OVERDUE">Overdue</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={classificationFilter}
                onValueChange={(v) => {
                  if (!v) return
                  startFilterTransition(() => {
                    setClassificationFilter(v)
                    setPage(1)
                  })
                }}
              >
                <SelectTrigger className="w-full sm:w-auto">
                  <span className="text-xs font-semibold text-muted-foreground shrink-0">Classification</span>
                  <span className="text-muted-foreground/30 shrink-0">·</span>
                  <SelectValue placeholder="All">{(v: string | null) => { if (!v || v === "all") return "All"; return classifications.find(c => c.id === v)?.name ?? v; }}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classifications</SelectItem>
                  {classifications.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                <SelectTrigger className="w-full sm:w-auto">
                  <span className="text-xs font-semibold text-muted-foreground shrink-0">Rows</span>
                  <span className="text-muted-foreground/30 shrink-0">·</span>
                  <SelectValue>{(v: string | null) => v ?? null}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 rows</SelectItem>
                  <SelectItem value="10">10 rows</SelectItem>
                  <SelectItem value="20">20 rows</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <FilterTransitionSurface active={isFilterPending}>
          <div className="overflow-x-auto rounded-lg border">
            <Table className="min-w-[880px]">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="min-w-[140px]">Item</TableHead>
                  <TableHead className="text-center">Qty</TableHead>
                  <TableHead>Issuance</TableHead>
                  <TableHead
                    className="cursor-pointer select-none min-w-[110px]"
                    title="Due date for borrowed deployments. Transfers and donations show a dash when not applicable."
                    onClick={() => toggleSort("expectedReturnAt")}
                  >
                    Expected return{" "}
                    <DeploymentSortIcon
                      field="expectedReturnAt"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none min-w-[120px]"
                    onClick={() => toggleSort("accountablePerson")}
                  >
                    Accountable{" "}
                    <DeploymentSortIcon
                      field="accountablePerson"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none min-w-[120px]"
                    onClick={() => toggleSort("deploymentLocation")}
                  >
                    Location{" "}
                    <DeploymentSortIcon
                      field="deploymentLocation"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none min-w-[100px] max-w-[140px]"
                    onClick={() => toggleSort("issuedBy")}
                  >
                    Issued by{" "}
                    <DeploymentSortIcon field="issuedBy" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none min-w-[100px] max-w-[140px]"
                    onClick={() => toggleSort("issuedTo")}
                  >
                    Issued to{" "}
                    <DeploymentSortIcon field="issuedTo" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={10}
                      className="h-32 text-center text-slate-500"
                    >
                      <ArrowLeftRight className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      No deployment records found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((dep) => {
                    const item = dep.item
                    const person = dep.accountablePerson
                    return (
                      <TableRow key={dep.id} className="hover:bg-slate-50">
                        <TableCell className="max-w-[220px]">
                          <p className="truncate font-medium text-slate-900">
                            {item?.description ?? "—"}
                          </p>
                          {item?.classification?.name ? (
                            <p className="truncate text-xs text-slate-500">{item.classification.name}</p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-center font-medium">
                          {dep.quantity ?? 1}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.issuanceStatus} />
                        </TableCell>
                        <TableCell className="text-sm">
                          <ExpectedReturnCell dep={dep} />
                        </TableCell>
                        <TableCell className="max-w-[140px] text-sm">
                          <span className="line-clamp-2" title={person?.name ?? undefined}>
                            {person?.name ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-[160px] text-sm">
                          <span className="line-clamp-2" title={dep.deploymentLocation}>
                            {dep.deploymentLocation}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-[140px] truncate text-sm" title={dep.issuedBy ?? undefined}>
                          {dep.issuedBy ?? "—"}
                        </TableCell>
                        <TableCell className="max-w-[140px] truncate text-sm font-medium" title={dep.issuedTo}>
                          {dep.issuedTo}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Link href={`/deployment-history/${dep.id}`}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-slate-500 hover:text-[#005cb9]"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            {canManageAssets && dep.status !== "RETURNED" &&
                              dep.status !== "DONATED" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-slate-500 hover:text-emerald-600"
                                  onClick={() => {
                                    setReturnPhotoFiles([])
                                    setReturnPhotoInputKey((k) => k + 1)
                                    setReturnDep(dep)
                                    setReturnDate(
                                      new Date().toISOString().split("T")[0]
                                    )
                                    setReturnRemarks("")
                                  }}
                                >
                                  <RotateCcw className="mr-1 h-3.5 w-3.5" />{" "}
                                  Return
                                </Button>
                              )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-col items-center gap-3 text-sm text-slate-500 sm:flex-row sm:justify-between">
              <span>
                Showing {(page - 1) * perPage + 1}–
                {Math.min(page * perPage, filtered.length)} of {filtered.length}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => startFilterTransition(() => setPage((p) => p - 1))}
                >
                  Previous
                </Button>
                <div className="hidden sm:flex sm:gap-2">
                  {Array.from({ length: totalPages }, (_, i) => (
                    <Button
                      key={i}
                      variant={page === i + 1 ? "default" : "outline"}
                      size="sm"
                      className={
                        page === i + 1 ? "bg-[#005cb9] hover:bg-[#004a97]" : ""
                      }
                      onClick={() => startFilterTransition(() => setPage(i + 1))}
                    >
                      {i + 1}
                    </Button>
                  ))}
                </div>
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
          )}
          </FilterTransitionSurface>
        </CardContent>
      </Card>

      {canManageAssets ? (
        <Dialog
          open={!!returnDep}
          onOpenChange={(open) => {
            if (!open) {
              setReturnDep(null)
              setReturnRemarks("")
              setReturnPhotoFiles([])
              setReturnPhotoInputKey((k) => k + 1)
            }
          }}
        >
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Mark as Returned</DialogTitle>
              <DialogDescription>Record the return of this deployment.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div className="rounded-xl border bg-slate-50/40 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Date returned</p>
                <div className="space-y-2">
                  <Label>Date Returned *</Label>
                  <Input
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="h-11 rounded-xl bg-white"
                  />
                </div>
              </div>
              <div className="rounded-xl border bg-slate-50/40 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Remarks</p>
                <div className="space-y-2">
                  <Label>Remarks *</Label>
                  <Textarea
                    placeholder="Return condition and notes..."
                    value={returnRemarks}
                    onChange={(e) => setReturnRemarks(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <div className="rounded-xl border bg-slate-50/40 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Return photos *</p>
                <p className="mb-3 text-xs text-slate-500">
                  Upload at least one image documenting the condition of the item when returned.
                </p>
                <Input
                  key={returnPhotoInputKey}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  required
                  onChange={(e) => setReturnPhotoFiles(Array.from(e.target.files ?? []))}
                />
                {returnPhotoFiles.length > 0 ? (
                  <p className="mt-2 text-xs text-slate-500">{returnPhotoFiles.length} file(s) selected</p>
                ) : (
                  <p className="mt-2 text-xs text-amber-700">At least one image is required.</p>
                )}
              </div>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                disabled={isConfirmingReturn}
                onClick={() => setReturnDep(null)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
                disabled={
                  isConfirmingReturn ||
                  !returnRemarks.trim() ||
                  returnPhotoFiles.length === 0
                }
                onClick={() => void confirmReturn()}
              >
                {isConfirmingReturn ? "Saving…" : "Confirm Return"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}
