"use client"

import { useState, useMemo, useEffect, useTransition } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  Package,
  Plus,
  Search,
  Eye,
  MoreHorizontal,
  Pencil,
  Archive,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Check,
  HandCoins,
  ArrowRightLeft,
  WifiOff,
} from "lucide-react"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import { EmptyState } from "@/components/ui/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"
import { BarcodeScanner } from "@/components/barcode-scanner"
import { BorrowDialog } from "@/components/borrow-dialog"
import { DeployItemDialog } from "@/components/deploy-item-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  itemsApi,
  classificationsApi,
  accountablePersonsApi,
  photosApi,
} from "@/lib/api-client"
import {
  parseItemWithClassification,
  parseClassification,
  parseAccountablePerson,
  type ItemWithClassification,
} from "@/lib/api-mappers"
import { cn } from "@/lib/utils"
import { getApiErrorMessage } from "@/lib/api-error"
import { isSuppliesClassificationName } from "@/lib/supplies"
import { useAuth } from "@/hooks/use-auth"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { FilterTransitionSurface } from "@/components/filter-transition"

type SortField = "description" | "dateIssued" | "unitValue" | "classificationName"
type SortDir = "asc" | "desc"

function InventorySortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField
  sortField: SortField
  sortDir: SortDir
}) {
  if (sortField !== field) {
    return <ChevronsUpDown className="ml-1 inline h-3.5 w-3.5 text-slate-400" />
  }
  return sortDir === "asc" ? (
    <ChevronUp className="ml-1 inline h-3.5 w-3.5" />
  ) : (
    <ChevronDown className="ml-1 inline h-3.5 w-3.5" />
  )
}

export default function InventoryPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === "ADMIN"
  const canManageAssets = user?.role === "ADMIN" || user?.role === "STAFF"
  const queryClient = useQueryClient()
  const [isFilterPending, startFilterTransition] = useTransition()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const { data: classifications = [], isLoading: catLoading } = useQuery({
    queryKey: ["classifications"],
    queryFn: async () => (await classificationsApi.list()).map(parseClassification),
    enabled: !!user,
  })

  const { data: accountablePersons = [], isLoading: apLoading } = useQuery({
    queryKey: ["accountable-persons"],
    queryFn: async () =>
      (await accountablePersonsApi.list()).map(parseAccountablePerson),
    enabled: !!user,
  })

  const [search, setSearch] = useState("")
  const [classificationFilter, setClassificationFilter] = useState("all")
  const [sortField, setSortField] = useState<SortField>("dateIssued")
  const [sortDir, setSortDir] = useState<SortDir>("desc")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [addOpen, setAddOpen] = useState(false)
  const [editItem, setEditItem] = useState<ItemWithClassification | null>(null)
  const [discardItem, setDiscardItem] = useState<ItemWithClassification | null>(null)
  const [inventoryTab, setInventoryTab] = useState<"active" | "discarded">("active")
  const [borrowOpen, setBorrowOpen] = useState(false)
  const [deployOpen, setDeployOpen] = useState(false)
  const [accountablePersonComboboxOpen, setAccountablePersonComboboxOpen] = useState(false)
  const [accountablePersonSearch, setAccountablePersonSearch] = useState("")
  const [addItemPhotoFiles, setAddItemPhotoFiles] = useState<File[]>([])
  const [addItemPhotoInputKey, setAddItemPhotoInputKey] = useState(0)
  const [isAddingItem, setIsAddingItem] = useState(false)

  const [form, setForm] = useState({
    classificationId: "",
    accountablePersonId: "",
    article: "",
    description: "",
    serialNumber: "",
    propertyNumber: "",
    unitOfMeasure: "pc",
    unitValue: "",
    quantity: "1",
    dateIssued: "",
    location: "",
  })

  const resetForm = () => {
    setForm({
      classificationId: "",
      accountablePersonId: "",
      article: "",
      description: "",
      serialNumber: "",
      propertyNumber: "",
      unitOfMeasure: "pc",
      unitValue: "",
      quantity: "1",
      dateIssued: "",
      location: "",
    })
    setAddItemPhotoFiles([])
    setAddItemPhotoInputKey((k) => k + 1)
  }

  const isItemFormValid =
    !!form.classificationId.trim() &&
    !!form.article.trim() &&
    !!form.description.trim() &&
    !!form.serialNumber.trim() &&
    !!form.propertyNumber.trim() &&
    !!form.unitOfMeasure.trim() &&
    !!form.unitValue.trim() &&
    Number(form.unitValue) >= 0 &&
    !!form.quantity.trim() &&
    Number(form.quantity) > 0 &&
    !!form.dateIssued.trim() &&
    !!form.location.trim() &&
    !!form.accountablePersonId.trim()

  const debouncedSearch = useDebouncedValue(search, 300)
  const debouncedAccountablePersonSearch = useDebouncedValue(accountablePersonSearch, 300)

  const statusFilter = useMemo(() => {
    const raw = searchParams.get("status")
    if (!raw || raw === "all") return "all"
    if (raw === "NEEDS_ATTENTION") return "NEEDS_ATTENTION"
    if (["SERVICEABLE", "UNSERVICEABLE", "DEPLOYED", "ON_HOLD"].includes(raw)) return raw
    return "all"
  }, [searchParams])

  useEffect(() => {
    const id = setTimeout(() => setPage(1), 0)
    return () => clearTimeout(id)
  }, [statusFilter, classificationFilter, debouncedSearch])

  useEffect(() => {
    const id = setTimeout(() => setPage(1), 0)
    return () => clearTimeout(id)
  }, [inventoryTab])

  const listParams = useMemo(() => {
    const sortBy =
      sortField === "classificationName"
        ? "classification"
        : sortField === "dateIssued"
          ? "dateIssued"
          : sortField === "unitValue"
            ? "unitValue"
            : "description"
    const params: Record<string, string | number> = {
      page,
      limit: perPage,
      sortBy,
      sortOrder: sortDir,
    }
    const q = debouncedSearch.trim()
    if (q) params.search = q
    if (classificationFilter !== "all") params.classificationId = classificationFilter
    if (statusFilter === "NEEDS_ATTENTION") params.needsAttention = "true"
    else if (statusFilter !== "all") params.status = statusFilter
    const viewingSuppliesOnly =
      classificationFilter !== "all" &&
      classifications.some(
        (c) => c.id === classificationFilter && isSuppliesClassificationName(c.name)
      )
    if (!viewingSuppliesOnly) {
      params.excludeSupplies = "true"
    }
    if (isAdmin && inventoryTab === "discarded") {
      params.discardedOnly = "true"
    }
    return params
  }, [
    page,
    perPage,
    debouncedSearch,
    classificationFilter,
    statusFilter,
    sortField,
    sortDir,
    classifications,
    isAdmin,
    inventoryTab,
  ])

  const {
    data: itemsRes,
    isError: itemsError,
    isLoading: itemsLoading,
    isFetching: itemsFetching,
    isPlaceholderData: itemsPlaceholder,
  } = useQuery({
    queryKey: ["items", "inventory", listParams],
    queryFn: () => itemsApi.list(listParams),
    enabled: !!user,
    placeholderData: keepPreviousData,
  })

  const listTransitionActive =
    (itemsFetching && itemsPlaceholder) || isFilterPending

  const itemsList: ItemWithClassification[] = useMemo(
    () => (itemsRes?.data ?? []).map(parseItemWithClassification),
    [itemsRes]
  )
  const totalPages = itemsRes?.totalPages ?? 1
  const paginated = itemsList

  const { data: deployPickerRes } = useQuery({
    queryKey: ["items", "deploy-picker"],
    queryFn: () =>
      itemsApi.list({
        page: 1,
        limit: 500,
        status: "SERVICEABLE",
        excludeSupplies: "true",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    enabled: !!user && deployOpen && canManageAssets,
  })
  const deployPickerItems = useMemo(
    () =>
      (deployPickerRes?.data ?? [])
        .map(parseItemWithClassification)
        .filter((i) => i.availableQuantity >= 1),
    [deployPickerRes]
  )

  const selectedAccountablePerson = useMemo(
    () => accountablePersons.find((person) => person.id === form.accountablePersonId) ?? null,
    [accountablePersons, form.accountablePersonId]
  )

  const filteredAccountablePersons = useMemo(() => {
    if (!debouncedAccountablePersonSearch) return accountablePersons
    const searchText = debouncedAccountablePersonSearch.toLowerCase()
    return accountablePersons.filter((person) =>
      `${person.name} ${person.position} ${person.department ?? ""}`
        .toLowerCase()
        .includes(searchText)
    )
  }, [accountablePersons, debouncedAccountablePersonSearch])

  const isPageLoading = catLoading || apLoading || itemsLoading

  const toggleSort = (field: SortField) => {
    startFilterTransition(() => {
      setPage(1)
      if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc")
      else {
        setSortField(field)
        setSortDir("asc")
      }
    })
  }

  const handleAdd = async () => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (!isItemFormValid) {
      toast.error("Please complete all required fields before adding an item")
      return
    }
    if (addItemPhotoFiles.length === 0) {
      toast.error("Add at least one documentation photo")
      return
    }
    if (!user) return
    try {
      setIsAddingItem(true)
      const rawCreated = await itemsApi.create({
        classificationId: form.classificationId,
        article: form.article || null,
        description: form.description,
        serialNumber: form.serialNumber || null,
        propertyNumber: form.propertyNumber || null,
        unitOfMeasure: form.unitOfMeasure,
        unitValue: form.unitValue ? parseFloat(form.unitValue) : null,
        quantity: parseInt(form.quantity, 10) || 1,
        deliveryDate: new Date().toISOString(),
        dateIssued: form.dateIssued ? new Date(form.dateIssued).toISOString() : new Date().toISOString(),
        location: form.location,
        status: "SERVICEABLE",
        addedById: user.id,
        accountablePersonId: form.accountablePersonId,
      })
      const created = parseItemWithClassification(rawCreated)
      try {
        await photosApi.upload({
          itemId: created.id,
          photoType: "ITEM",
          files: addItemPhotoFiles,
        })
      } catch (uploadErr) {
        toast.error(
          getApiErrorMessage(uploadErr, "Item was saved but documentation photos failed to upload")
        )
      }
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      setAddOpen(false)
      resetForm()
      toast.success("Item added successfully")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to add item"))
    } finally {
      setIsAddingItem(false)
    }
  }

  const handleEdit = async () => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (!editItem) return
    try {
      await itemsApi.update(editItem.id, {
        classificationId: form.classificationId || editItem.classificationId,
        article: (form.article || editItem.article) ?? null,
        description: form.description || editItem.description,
        serialNumber: (form.serialNumber || editItem.serialNumber) ?? null,
        propertyNumber: (form.propertyNumber || editItem.propertyNumber) ?? null,
        unitOfMeasure: form.unitOfMeasure || editItem.unitOfMeasure,
        unitValue: form.unitValue
          ? parseFloat(form.unitValue)
          : editItem.unitValue,
        quantity: form.quantity
          ? parseInt(form.quantity, 10)
          : editItem.quantity,
        deliveryDate: editItem.deliveryDate.toISOString(),
        dateIssued: form.dateIssued
          ? new Date(form.dateIssued).toISOString()
          : editItem.dateIssued.toISOString(),
        location: form.location || editItem.location,
      })
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      setEditItem(null)
      resetForm()
      toast.success("Item updated successfully")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update item"))
    }
  }

  const handleDiscard = async () => {
    if (!isAdmin) {
      toast.error("Only Admin accounts can discard items")
      return
    }
    if (!discardItem) return
    try {
      await itemsApi.remove(discardItem.id)
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      setDiscardItem(null)
      toast.success("Item discarded. You can restore it from Discarded inventory.")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to discard item"))
    }
  }

  const handleRestore = async (item: ItemWithClassification) => {
    if (!isAdmin) {
      toast.error("Only Admin accounts can restore items")
      return
    }
    try {
      await itemsApi.restore(item.id)
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      toast.success("Item restored to active inventory")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to restore item"))
    }
  }

  const handleStatusUpdate = async (
    item: ItemWithClassification,
    status: "SERVICEABLE" | "ON_HOLD"
  ) => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    try {
      await itemsApi.update(item.id, { status })
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      toast.success(`Item marked as ${status === "ON_HOLD" ? "On Hold" : "Serviceable"}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update item status"))
    }
  }

  const openEdit = (item: ItemWithClassification) => {
    setForm({
      classificationId: item.classificationId,
      accountablePersonId: item.accountablePersonId,
      article: item.article ?? "",
      description: item.description,
      serialNumber: item.serialNumber ?? "",
      propertyNumber: item.propertyNumber ?? "",
      unitOfMeasure: item.unitOfMeasure,
      unitValue: item.unitValue?.toString() ?? "",
      quantity: item.quantity.toString(),
      dateIssued: item.dateIssued.toISOString().split("T")[0],
      location: item.location,
    })
    setEditItem(item)
  }

  const itemFormFields = (
    <div className="space-y-4 py-3">
      <div className="rounded-xl border bg-slate-50/40 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Item Details</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Classification *</Label>
            <Select value={form.classificationId} onValueChange={(v) => { if (v) setForm({ ...form, classificationId: v }) }}>
              <SelectTrigger className="w-full">
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Classification</span>
                <span className="shrink-0 text-muted-foreground/30">·</span>
                <SelectValue placeholder="Select classification">
                  {(v: string | null) => {
                    if (!v) return null
                    return classifications.find((c) => c.id === v)?.name ?? v
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {classifications.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Article *</Label>
            <Input value={form.article} onChange={(e) => setForm({ ...form, article: e.target.value })} placeholder="e.g., LAPTOPS" required />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Label>Description *</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Full item description"
            rows={3}
            required
          />
        </div>
      </div>

      <div className="rounded-xl border bg-slate-50/40 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Identification & Quantity</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Serial Number *</Label>
            <BarcodeScanner
              value={form.serialNumber}
              onChange={(v) => setForm({ ...form, serialNumber: v })}
              placeholder="Scan or type serial number"
            />
          </div>
          <div className="space-y-2">
            <Label>Property Number *</Label>
            <Input value={form.propertyNumber} onChange={(e) => setForm({ ...form, propertyNumber: e.target.value })} placeholder="Enter property number" required />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Unit of Measure *</Label>
            <Input value={form.unitOfMeasure} onChange={(e) => setForm({ ...form, unitOfMeasure: e.target.value })} required />
          </div>
          <div className="space-y-2">
            <Label>Unit Value (₱) *</Label>
            <Input type="number" min="0" value={form.unitValue} onChange={(e) => setForm({ ...form, unitValue: e.target.value })} placeholder="0.00" required />
          </div>
          <div className="space-y-2">
            <Label>Quantity *</Label>
            <Input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-slate-50/40 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Dates & Location</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Date Issued *</Label>
            <Input
              type="date"
              value={form.dateIssued}
              onChange={(e) => setForm({ ...form, dateIssued: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Location *</Label>
            <Input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g., DICT NV Office"
              required
            />
          </div>
        </div>
      </div>

      {!editItem ? (
        <div className="rounded-xl border bg-slate-50/40 p-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Documentation photo *
          </p>
          <p className="mb-3 text-xs text-slate-500">
            Upload at least one image showing what the item looks like.
          </p>
          <Input
            key={addItemPhotoInputKey}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            required
            onChange={(e) => setAddItemPhotoFiles(Array.from(e.target.files ?? []))}
          />
          {addItemPhotoFiles.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500">{addItemPhotoFiles.length} file(s) selected</p>
          ) : (
            <p className="mt-2 text-xs text-amber-700">At least one image is required.</p>
          )}
        </div>
      ) : null}

      {!editItem ? (
        <div className="rounded-xl border bg-slate-50/40 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Accountability</p>
          <div className="space-y-2">
            <Label>Accountable Person *</Label>
            <Popover
              open={accountablePersonComboboxOpen}
              onOpenChange={setAccountablePersonComboboxOpen}
            >
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={accountablePersonComboboxOpen}
                    className="w-full justify-between"
                  >
                    <span className="truncate text-left">
                      {selectedAccountablePerson
                        ? `${selectedAccountablePerson.name}${selectedAccountablePerson.department ? ` — ${selectedAccountablePerson.department}` : ""}`
                        : "Search and select person"}
                    </span>
                    <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                  </Button>
                }
              />
              <PopoverContent className="w-(--anchor-width) max-w-[calc(100vw-3rem)] p-0" align="start">
                <Command>
                  <CommandInput
                    placeholder="Search by name, position, or department..."
                    value={accountablePersonSearch}
                    onValueChange={setAccountablePersonSearch}
                  />
                  <CommandList>
                    <CommandEmpty>No accountable persons found.</CommandEmpty>
                    <CommandGroup>
                      {filteredAccountablePersons.map((person) => (
                        <CommandItem
                          key={person.id}
                          value={`${person.name} ${person.position} ${person.department ?? ""}`}
                          onSelect={() => {
                            setForm((f) => ({ ...f, accountablePersonId: person.id }))
                            setAccountablePersonComboboxOpen(false)
                            setAccountablePersonSearch("")
                          }}
                        >
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate font-medium">{person.name}</span>
                            <span className="truncate text-xs text-slate-500">
                              {person.position}
                              {person.department ? ` • ${person.department}` : ""}
                            </span>
                          </div>
                          <Check
                            className={cn(
                              "ml-auto size-4",
                              form.accountablePersonId === person.id ? "opacity-100" : "opacity-0"
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      ) : null}
    </div>
  )

  if (isPageLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-72" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-full sm:w-44" />
              <Skeleton className="h-10 w-full sm:w-40" />
              <Skeleton className="h-10 w-full sm:w-28" />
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
      {itemsError ? (
        <Callout variant="destructive" icon={WifiOff} title="Could not load inventory">
          Check that the API is running on port 3001, <code className="rounded bg-rose-100/80 px-1 font-mono text-[12px] dark:bg-rose-900/40">NEXT_PUBLIC_API_BASE_URL</code> matches, and you are signed in. Retry after starting{" "}
          <code className="rounded bg-rose-100/80 px-1 font-mono text-[12px] dark:bg-rose-900/40">npm run start:dev</code> in <code className="rounded bg-rose-100/80 px-1 font-mono text-[12px] dark:bg-rose-900/40">server</code>.
        </Callout>
      ) : null}
      {!canManageAssets ? (
        <Callout title="Viewer Mode" className="border-blue-200 bg-blue-50/60 text-blue-800">
          You have read-only access. Editing, adding, borrowing, and deploying items are disabled.
        </Callout>
      ) : null}
      <PageToolbar description="Equipment and assets. Search, filter, and sort below.">
        {canManageAssets && inventoryTab === "active" ? (
          <>
            <Button variant="outline" onClick={() => setDeployOpen(true)} className="flex-1 sm:flex-none">
              <ArrowRightLeft className="mr-2 h-4 w-4" /> New Deployment
            </Button>
            <Button variant="outline" onClick={() => setBorrowOpen(true)} className="flex-1 sm:flex-none">
              <HandCoins className="mr-2 h-4 w-4" /> Borrow
            </Button>
            <Button onClick={() => { resetForm(); setAddOpen(true) }} className="flex-1 sm:flex-none">
              <Plus className="mr-2 h-4 w-4" /> Add Item
            </Button>
          </>
        ) : null}
      </PageToolbar>

      {isAdmin ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">View</span>
          <div className="inline-flex rounded-lg border border-border/80 bg-muted/30 p-0.5">
            <Button
              type="button"
              variant={inventoryTab === "active" ? "secondary" : "ghost"}
              size="sm"
              className="rounded-md px-3"
              onClick={() => startFilterTransition(() => setInventoryTab("active"))}
            >
              Active inventory
            </Button>
            <Button
              type="button"
              variant={inventoryTab === "discarded" ? "secondary" : "ghost"}
              size="sm"
              className="rounded-md px-3"
              onClick={() => startFilterTransition(() => setInventoryTab("discarded"))}
            >
              Discarded
            </Button>
          </div>
          {inventoryTab === "discarded" ? (
            <p className="text-xs text-muted-foreground">
              Discarded items are hidden from reports and active lists until restored.
            </p>
          ) : null}
        </div>
      ) : null}

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by description, serial no., property no..."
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
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">Classification</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <SelectValue placeholder="All">
                    {(v: string | null) => {
                      if (!v || v === "all") return "All"
                      return classifications.find((c) => c.id === v)?.name ?? v
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classifications</SelectItem>
                  {classifications.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">Status</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <SelectValue placeholder="All">
                    {(v: string | null) => {
                      const m: Record<string, string> = {
                        all: "All",
                        SERVICEABLE: "Serviceable",
                        UNSERVICEABLE: "Unserviceable",
                        NEEDS_ATTENTION: "Needs Attention",
                        DEPLOYED: "Deployed",
                        ON_HOLD: "On Hold",
                      }
                      return v ? (m[v] ?? v) : null
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="SERVICEABLE">Serviceable</SelectItem>
                  <SelectItem value="UNSERVICEABLE">Unserviceable</SelectItem>
                  <SelectItem value="NEEDS_ATTENTION">Needs Attention</SelectItem>
                  <SelectItem value="DEPLOYED">Deployed</SelectItem>
                  <SelectItem value="ON_HOLD">On Hold</SelectItem>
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
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">Rows</span>
                  <span className="shrink-0 text-muted-foreground/30">·</span>
                  <SelectValue>{(v: string | null) => v ?? null}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 rows</SelectItem>
                  <SelectItem value="10">10 rows</SelectItem>
                  <SelectItem value="20">20 rows</SelectItem>
                  <SelectItem value="50">50 rows</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <FilterTransitionSurface active={listTransitionActive}>
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("classificationName")}>
                    Classification{" "}
                    <InventorySortIcon field="classificationName" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("description")}>
                    Description{" "}
                    <InventorySortIcon field="description" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead>Serial No.</TableHead>
                  <TableHead>Property No.</TableHead>
                  <TableHead className="text-center">Qty</TableHead>
                  <TableHead className="cursor-pointer select-none text-right" onClick={() => toggleSort("unitValue")}>
                    Unit Value{" "}
                    <InventorySortIcon field="unitValue" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("dateIssued")}>
                    Date Issued{" "}
                    <InventorySortIcon field="dateIssued" sortField={sortField} sortDir={sortDir} />
                  </TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="p-0">
                      <EmptyState
                        icon={Package}
                        title={inventoryTab === "discarded" ? "No discarded items" : "No items match"}
                        description={
                          inventoryTab === "discarded"
                            ? "Nothing in the discard bin matches your filters."
                            : "Try adjusting search or filters, or add a new item."
                        }
                        className="border-0 bg-transparent"
                        action={
                          inventoryTab === "active" && canManageAssets ? (
                            <Button size="sm" onClick={() => { resetForm(); setAddOpen(true) }}>
                              <Plus className="mr-2 h-4 w-4" /> Add item
                            </Button>
                          ) : undefined
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((item) => (
                    <TableRow key={item.id} className="transition-colors hover:bg-muted/40">
                      <TableCell className="text-xs text-slate-600">{item.classification?.name ?? "—"}</TableCell>
                      <TableCell className="max-w-[200px] truncate font-medium">{item.description}</TableCell>
                      <TableCell className="text-sm text-slate-600">{item.serialNumber ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{item.propertyNumber ?? "—"}</TableCell>
                      <TableCell className="text-center">
                        {item.availableQuantity}/{item.quantity}
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {item.unitValue ? `₱${item.unitValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}` : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">{format(item.dateIssued, "MMM dd, yyyy")}</TableCell>
                      <TableCell className="max-w-[120px] truncate text-sm text-slate-600">{item.location}</TableCell>
                      <TableCell><StatusBadge status={item.status} /></TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Link href={`/inventory/${item.id}`}>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-blue-600">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          {inventoryTab === "discarded" && isAdmin ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-muted hover:text-slate-700">
                                <MoreHorizontal className="h-4 w-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44 rounded-xl">
                                <DropdownMenuItem onClick={() => void handleRestore(item)}>
                                  <RotateCcw className="mr-2 h-4 w-4" />
                                  Restore item
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : canManageAssets ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-muted hover:text-slate-700">
                                <MoreHorizontal className="h-4 w-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44 rounded-xl">
                                <DropdownMenuItem onClick={() => openEdit(item)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit item
                                </DropdownMenuItem>
                                {item.status === "ON_HOLD" && item.availableQuantity > 0 ? (
                                  <DropdownMenuItem onClick={() => handleStatusUpdate(item, "SERVICEABLE")}>
                                    <Check className="mr-2 h-4 w-4" />
                                    Mark Serviceable
                                  </DropdownMenuItem>
                                ) : item.availableQuantity > 0 ? (
                                  <DropdownMenuItem onClick={() => handleStatusUpdate(item, "ON_HOLD")}>
                                    <Check className="mr-2 h-4 w-4" />
                                    Mark On Hold
                                  </DropdownMenuItem>
                                ) : null}
                                {isAdmin ? (
                                  <DropdownMenuItem
                                    onClick={() => setDiscardItem(item)}
                                    className="text-amber-700 focus:text-amber-700"
                                  >
                                    <Archive className="mr-2 h-4 w-4" />
                                    Discard item
                                  </DropdownMenuItem>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-col items-center gap-3 text-sm text-slate-500 sm:flex-row sm:justify-between">
              <span>Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, itemsRes?.total ?? 0)} of {itemsRes?.total ?? 0} items</span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => startFilterTransition(() => setPage((p) => p - 1))}
                >
                  Previous
                </Button>
                <div className="hidden gap-2 sm:flex">
                  {Array.from({ length: totalPages }, (_, i) => (
                    <Button
                      key={i}
                      variant={page === i + 1 ? "default" : "outline"}
                      size="sm"
                      className={page === i + 1 ? "bg-blue-600 hover:bg-blue-700" : ""}
                      onClick={() => startFilterTransition(() => setPage(i + 1))}
                    >
                      {i + 1}
                    </Button>
                  ))}
                </div>
                <span className="flex items-center px-2 text-xs sm:hidden">
                  {page} / {totalPages}
                </span>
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

      {canManageAssets ? <Dialog open={addOpen} onOpenChange={(open) => {
        setAddOpen(open)
        if (!open) {
          setAccountablePersonComboboxOpen(false)
          setAccountablePersonSearch("")
          setAddItemPhotoFiles([])
          setAddItemPhotoInputKey((k) => k + 1)
        }
      }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add New Item</DialogTitle>
            <DialogDescription>Add a new item to the inventory. It will be marked as Serviceable by default.</DialogDescription>
          </DialogHeader>
          {itemFormFields}
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setAddOpen(false)} className="w-full sm:w-auto">Cancel</Button>
            <Button
              disabled={!isItemFormValid || isAddingItem || addItemPhotoFiles.length === 0}
              className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
              onClick={() => void handleAdd()}
            >
              {isAddingItem ? "Adding…" : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      {canManageAssets ? <Dialog open={!!editItem} onOpenChange={(open) => { if (!open) setEditItem(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Item</DialogTitle>
            <DialogDescription>Update the item details below.</DialogDescription>
          </DialogHeader>
          {itemFormFields}
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setEditItem(null)} className="w-full sm:w-auto">Cancel</Button>
            <Button className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto" onClick={handleEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      {isAdmin ? <Dialog open={!!discardItem} onOpenChange={(open) => { if (!open) setDiscardItem(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Discard item</DialogTitle>
            <DialogDescription>
              Discard moves &quot;{discardItem?.description}&quot; out of active inventory. It stays in the database
              and can be restored from the Discarded view while there are no active deployments on this item.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setDiscardItem(null)} className="w-full sm:w-auto">Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDiscard()} className="w-full sm:w-auto">
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      {canManageAssets ? <BorrowDialog open={borrowOpen} onOpenChange={setBorrowOpen} /> : null}

      {canManageAssets ? (
        <DeployItemDialog
          open={deployOpen}
          onOpenChange={setDeployOpen}
          variant="from-list"
          deployableItems={deployPickerItems}
          accountablePersons={accountablePersons}
        />
      ) : null}
    </div>
  )
}
