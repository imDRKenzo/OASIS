"use client"

import { useState, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Search, Package, ArrowRight, ArrowLeft, X, ChevronsUpDown, Check, Minus, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { itemsApi, accountablePersonsApi, deploymentsApi, photosApi } from "@/lib/api-client"
import {
  parseDeploymentFull,
  parseItemWithClassification,
  parseAccountablePerson,
} from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

interface BorrowDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  preSelectedItemId?: string
}

export function BorrowDialog({
  open,
  onOpenChange,
  preSelectedItemId,
}: BorrowDialogProps) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: items = [] } = useQuery({
    queryKey: ["items", "borrow", "serviceable", open],
    queryFn: async () => {
      const r = await itemsApi.list({
        status: "SERVICEABLE",
        excludeSupplies: "true",
        limit: 500,
        page: 1,
      })
      // Only show items that still have available stock
      return r.data.map(parseItemWithClassification).filter((i) => i.availableQuantity > 0)
    },
    enabled: open,
  })

  const { data: accountablePersons = [] } = useQuery({
    queryKey: ["accountable-persons", "borrow", open],
    queryFn: async () =>
      (await accountablePersonsApi.list()).map(parseAccountablePerson),
    enabled: open,
  })

  const [step, setStep] = useState<1 | 2>(1)
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(
    preSelectedItemId ? [preSelectedItemId] : []
  )
  const [quantities, setQuantities] = useState<Record<string, string>>(
    preSelectedItemId ? { [preSelectedItemId]: "1" } : {}
  )
  const [itemSearch, setItemSearch] = useState("")
  const [personSearch, setPersonSearch] = useState("")
  const [personComboboxOpen, setPersonComboboxOpen] = useState(false)
  const [form, setForm] = useState({
    accountablePersonId: "",
    location: "",
    issuedBy: "",
    issuedTo: "",
    expectedReturn: "",
    remarks: "",
  })
  const [borrowPhotoFiles, setBorrowPhotoFiles] = useState<File[]>([])
  const [borrowPhotoInputKey, setBorrowPhotoInputKey] = useState(0)
  const [isSubmittingBorrow, setIsSubmittingBorrow] = useState(false)

  const debouncedItemSearch = useDebouncedValue(itemSearch, 300)
  const debouncedPersonSearch = useDebouncedValue(personSearch, 300)

  const filteredItems = useMemo(() => {
    const s = debouncedItemSearch.toLowerCase()
    if (!s) return items
    return items.filter(
      (i) =>
        i.description.toLowerCase().includes(s) ||
        (i.classification?.name?.toLowerCase().includes(s) ?? false) ||
        (i.serialNumber?.toLowerCase().includes(s) ?? false) ||
        (i.article?.toLowerCase().includes(s) ?? false)
    )
  }, [items, debouncedItemSearch])

  const filteredPersons = useMemo(() => {
    const s = debouncedPersonSearch.toLowerCase()
    if (!s) return accountablePersons
    return accountablePersons.filter((person) =>
      `${person.name} ${person.position} ${person.department ?? ""}`
        .toLowerCase()
        .includes(s)
    )
  }, [accountablePersons, debouncedPersonSearch])

  const toggleItem = (itemId: string) => {
    setSelectedItemIds((prev) => {
      if (prev.includes(itemId)) {
        setQuantities((q) => {
          const next = { ...q }
          delete next[itemId]
          return next
        })
        return prev.filter((id) => id !== itemId)
      }
      setQuantities((q) => ({ ...q, [itemId]: "1" }))
      return [...prev, itemId]
    })
  }

  const handleSubmit = async () => {
    if (
      !user ||
      !form.accountablePersonId ||
      !form.location ||
      !form.issuedBy ||
      !form.issuedTo ||
      !form.expectedReturn ||
      !form.remarks.trim()
    ) {
      toast.error("Please fill in all required fields")
      return
    }
    if (borrowPhotoFiles.length === 0) {
      toast.error("Add at least one deployment photo")
      return
    }

    const failed: Array<{ description: string; reason: string }> = []
    let succeeded = 0
    let photoUploadFailures = 0

    try {
      setIsSubmittingBorrow(true)

      for (const itemId of selectedItemIds) {
        const item = items.find((i) => i.id === itemId)
        const qty = Math.max(1, parseInt(quantities[itemId] ?? "1") || 1)
        try {
          const rawCreated = await deploymentsApi.create({
            itemId,
            accountablePersonId: form.accountablePersonId,
            quantity: qty,
            deploymentDate: new Date().toISOString(),
            deploymentLocation: form.location.trim(),
            issuedBy: form.issuedBy.trim(),
            issuedTo: form.issuedTo,
            dateIssued: new Date().toISOString(),
            dateReceived: null,
            dateReturned: null,
            transferFrom: null,
            transferTo: null,
            issuanceStatus: "BORROWED",
            remarks: form.remarks.trim(),
            status: "BORROWED",
            expectedReturnAt: new Date(form.expectedReturn).toISOString(),
          })
          const created = parseDeploymentFull(rawCreated)
          try {
            await photosApi.upload({
              deploymentId: created.id,
              itemId,
              photoType: "DEPLOYMENT",
              files: borrowPhotoFiles,
            })
            await queryClient.invalidateQueries({ queryKey: ["deployments", created.id] })
          } catch {
            photoUploadFailures++
          }
          succeeded++
        } catch (err) {
          const reason =
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
            "Unknown error"
          failed.push({ description: item?.description ?? itemId, reason })
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["items"] })
      await queryClient.invalidateQueries({ queryKey: ["deployments"] })
      await queryClient.invalidateQueries({ queryKey: ["items", "dashboard"] })

      if (failed.length === 0) {
        toast.success(`${succeeded} item(s) borrowed successfully`)
        if (photoUploadFailures > 0) {
          toast.error(
            `${photoUploadFailures} deployment(s) saved but documentation photo upload failed`
          )
        }
        resetAndClose()
      } else if (succeeded > 0) {
        toast.warning(
          `${succeeded} item(s) borrowed, but ${failed.length} failed: ${failed.map((f) => `${f.description} (${f.reason})`).join("; ")}`
        )
        if (photoUploadFailures > 0) {
          toast.error(
            `${photoUploadFailures} deployment(s) saved but documentation photo upload failed`
          )
        }
        resetAndClose()
      } else {
        toast.error(
          `All items failed: ${failed.map((f) => `${f.description} — ${f.reason}`).join("; ")}`
        )
      }
    } finally {
      setIsSubmittingBorrow(false)
    }
  }

  const resetAndClose = () => {
    setStep(1)
    setSelectedItemIds(preSelectedItemId ? [preSelectedItemId] : [])
    setQuantities(preSelectedItemId ? { [preSelectedItemId]: "1" } : {})
    setItemSearch("")
    setPersonSearch("")
    setForm({
      accountablePersonId: "",
      location: "",
      issuedBy: "",
      issuedTo: "",
      expectedReturn: "",
      remarks: "",
    })
    setBorrowPhotoFiles([])
    setBorrowPhotoInputKey((k) => k + 1)
    onOpenChange(false)
  }

  const selectedItems = items.filter((i) => selectedItemIds.includes(i.id))

  const selectedPerson = useMemo(
    () => accountablePersons.find((person) => person.id === form.accountablePersonId) ?? null,
    [accountablePersons, form.accountablePersonId]
  )

  const canConfirmBorrow =
    !!form.accountablePersonId &&
    !!form.location.trim() &&
    !!form.issuedBy.trim() &&
    !!form.issuedTo.trim() &&
    !!form.expectedReturn &&
    !!form.remarks.trim() &&
    selectedItemIds.length > 0 &&
    borrowPhotoFiles.length > 0

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetAndClose() }}>
      <DialogContent className="!flex max-h-[min(92dvh,calc(100svh-1rem))] min-h-0 w-[min(100%,calc(100dvw-1rem))] max-w-2xl !flex-col gap-0 overflow-hidden p-0 sm:max-h-[90vh]">
        <div className="shrink-0 border-b border-border/60 px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-6">
          <DialogHeader className="space-y-1.5 sm:space-y-2">
            <DialogTitle className="text-[17px] sm:text-lg">
              {step === 1 ? "Select Items to Borrow" : "Borrower Details"}
            </DialogTitle>
            <DialogDescription>
              {step === 1
                ? "Select one or more serviceable items from the list below."
                : "Fill in the borrower information to complete the transaction."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
        {step === 1 && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Select items</p>
              {selectedItemIds.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {selectedItems.map((item) => (
                    <Badge
                      key={item.id}
                      variant="secondary"
                      className="gap-1 rounded-lg py-1 pl-2.5 pr-1.5"
                    >
                      <span className="max-w-40 truncate text-xs">
                        {item.description}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className="rounded p-0.5 hover:bg-slate-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search by description, SN, class…"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  className="h-10 min-w-0 max-w-full rounded-xl bg-white pl-9"
                />
              </div>

              <div className="mt-3 max-h-80 min-w-0 overflow-y-auto overflow-x-hidden rounded-xl border bg-white">
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-sm text-muted-foreground">
                    <Package className="mb-2 h-8 w-8 text-slate-300" />
                    No serviceable items found
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const isSelected = selectedItemIds.includes(item.id)
                    return (
                      <label
                        key={item.id}
                        className={`flex min-w-0 cursor-pointer items-start gap-3 border-b px-3 py-3 transition-colors last:border-b-0 hover:bg-slate-50 sm:items-center sm:px-4 ${
                          isSelected ? "bg-blue-50/80" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleItem(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-600 sm:mt-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium break-words text-slate-900">
                            {item.description}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                            <span className="break-words">
                              {item.classification?.name ?? "—"}
                            </span>
                            {item.serialNumber && (
                              <>
                                <span className="hidden text-slate-300 sm:inline">&bull;</span>
                                <span className="break-all">SN: {item.serialNumber}</span>
                              </>
                            )}
                            <span className="text-slate-300">&bull;</span>
                            <span>
                              <span className="font-medium text-slate-700">{item.availableQuantity}</span>
                              {" "}avail
                              {item.availableQuantity < item.quantity && (
                                <span className="text-slate-400"> / {item.quantity}</span>
                              )}
                            </span>
                          </div>
                        </div>
                      </label>
                    )
                  })
                )}
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {selectedItemIds.length} item(s) selected
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Items & quantities ({selectedItems.length})
              </p>
              <div className="max-h-52 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden pr-0.5">
                {selectedItems.map((item) => {
                  const qty = parseInt(quantities[item.id] ?? "1") || 1
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:gap-3 sm:px-3 sm:py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium break-words text-slate-800">{item.description}</p>
                        <p className="mt-0.5 break-words text-xs text-slate-400">
                          {item.classification?.name ?? "—"} &bull; Available:{" "}
                          <span className="font-medium text-slate-600">{item.availableQuantity}</span>
                          {item.availableQuantity < item.quantity && <span> / {item.quantity}</span>}
                        </p>
                      </div>
                      <div className="shrink-0 text-center">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Qty</p>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 shrink-0 rounded-lg"
                            disabled={qty <= 1}
                            onClick={() =>
                              setQuantities((q) => ({ ...q, [item.id]: String(Math.max(1, qty - 1)) }))
                            }
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={quantities[item.id] ?? "1"}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/[^0-9]/g, "")
                              setQuantities((q) => ({ ...q, [item.id]: raw }))
                            }}
                            onBlur={(e) => {
                              const v = Math.max(1, parseInt(e.target.value) || 1)
                              setQuantities((q) => ({ ...q, [item.id]: String(Math.min(v, item.availableQuantity)) }))
                            }}
                            className="h-7 w-10 rounded-lg px-1 text-center text-sm font-semibold"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 shrink-0 rounded-lg"
                            disabled={qty >= item.availableQuantity}
                            onClick={() =>
                              setQuantities((q) => ({ ...q, [item.id]: String(Math.min(qty + 1, item.availableQuantity)) }))
                            }
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Accountability</p>
              <div className="space-y-2">
                <Label>Accountable Person *</Label>
                <Popover open={personComboboxOpen} onOpenChange={setPersonComboboxOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={personComboboxOpen}
                        className="h-11 w-full min-w-0 max-w-full justify-between rounded-xl bg-white"
                      >
                        <span className="truncate text-left">
                          {selectedPerson
                            ? `${selectedPerson.name}${selectedPerson.department ? ` — ${selectedPerson.department}` : ""}`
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
                        value={personSearch}
                        onValueChange={setPersonSearch}
                      />
                      <CommandList>
                        <CommandEmpty>No accountable persons found.</CommandEmpty>
                        <CommandGroup>
                          {filteredPersons.map((person) => (
                            <CommandItem
                              key={person.id}
                              value={`${person.name} ${person.position} ${person.department ?? ""}`}
                              onSelect={() => {
                                setForm((f) => ({ ...f, accountablePersonId: person.id }))
                                setPersonComboboxOpen(false)
                                setPersonSearch("")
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

            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Location & expected return</p>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>Deployment Location *</Label>
                  <Input
                    placeholder="e.g., LGU Solano"
                    value={form.location}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, location: e.target.value }))
                    }
                    className="h-11 min-w-0 max-w-full rounded-xl bg-white"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>Expected Return Date *</Label>
                  <Input
                    type="date"
                    value={form.expectedReturn}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, expectedReturn: e.target.value }))
                    }
                    className="h-11 min-w-0 max-w-full rounded-xl bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Issued by & issued to</p>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>Issued By *</Label>
                  <Input
                    placeholder="Name of issuer"
                    value={form.issuedBy}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, issuedBy: e.target.value }))
                    }
                    className="h-11 min-w-0 max-w-full rounded-xl bg-white"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>Issued To *</Label>
                  <Input
                    placeholder="Recipient name/org"
                    value={form.issuedTo}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, issuedTo: e.target.value }))
                    }
                    className="h-11 min-w-0 max-w-full rounded-xl bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Remarks</p>
              <div className="min-w-0 space-y-2">
                <Label>Remarks *</Label>
                <Textarea
                  placeholder="Additional notes..."
                  value={form.remarks}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, remarks: e.target.value }))
                  }
                  className="min-w-0 max-w-full"
                />
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-3 sm:p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Deployment photos *</p>
              <p className="mb-3 text-xs text-slate-500">
                Upload at least one documentation image for these borrow deployments.
              </p>
              <Input
                key={borrowPhotoInputKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                required
                className="min-w-0 max-w-full"
                onChange={(e) => setBorrowPhotoFiles(Array.from(e.target.files ?? []))}
              />
              {borrowPhotoFiles.length > 0 ? (
                <p className="mt-2 text-xs text-slate-500">{borrowPhotoFiles.length} file(s) selected</p>
              ) : (
                <p className="mt-2 text-xs text-amber-700">At least one image is required.</p>
              )}
            </div>
          </div>
        )}
        </div>

        <DialogFooter className="!mx-0 !mb-0 !flex !flex-col gap-2 border-t bg-muted/50 px-4 py-3 sm:!flex-row sm:!justify-end sm:px-6 sm:py-4">
          {step === 1 && (
            <>
              <Button
                variant="outline"
                onClick={resetAndClose}
                className="w-full sm:ms-auto sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                disabled={selectedItemIds.length === 0}
                onClick={() => setStep(2)}
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
              >
                Next
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button
                variant="outline"
                disabled={isSubmittingBorrow}
                onClick={() => setStep(1)}
                className="w-full sm:ms-auto sm:w-auto"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                disabled={!canConfirmBorrow || isSubmittingBorrow}
                onClick={() => void handleSubmit()}
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
              >
                {isSubmittingBorrow ? "Processing…" : "Confirm Borrow"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
