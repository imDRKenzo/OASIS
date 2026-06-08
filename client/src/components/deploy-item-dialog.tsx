"use client"

import { useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronsUpDown, Check, Minus, Plus } from "lucide-react"
import { toast } from "sonner"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { getApiErrorMessage } from "@/lib/api-error"
import { parseDeploymentFull, type ItemWithClassification } from "@/lib/api-mappers"
import { deploymentsApi, photosApi } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type { AccountablePerson } from "@/types"

/** Keeps issuance Select controlled; Base UI treats `undefined` as uncontrolled. */
const ISSUANCE_STATUS_NONE = "__none__" as const

function initialDeployForm(lockedItemId?: string) {
  return {
    itemId: lockedItemId ?? "",
    accountablePersonId: "",
    location: "",
    issuedBy: "",
    issuedTo: "",
    issuanceStatus: "" as "" | "BORROWED" | "DONATED" | "TRANSFERRED",
    remarks: "",
    quantity: "1",
    expectedReturn: "",
  }
}

export type DeployItemDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant: "from-list" | "from-detail"
  /** SERVICEABLE items for the item picker (from-list). Ignored for from-detail if `lockedItem` is set. */
  deployableItems: ItemWithClassification[]
  /** When deploying from item detail page — skips item selection. */
  lockedItem?: ItemWithClassification | null
  accountablePersons: AccountablePerson[]
  /** When set, invalidates item-scoped deployment queries after success. */
  detailItemId?: string
}

export function DeployItemDialog({
  open,
  onOpenChange,
  variant,
  deployableItems,
  lockedItem,
  accountablePersons,
  detailItemId,
}: DeployItemDialogProps) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [deployItemComboboxOpen, setDeployItemComboboxOpen] = useState(false)
  const [deployPersonComboboxOpen, setDeployPersonComboboxOpen] = useState(false)
  const [deployItemSearch, setDeployItemSearch] = useState("")
  const [deployPersonSearch, setDeployPersonSearch] = useState("")
  const [deployForm, setDeployForm] = useState(() =>
    initialDeployForm(lockedItem?.id)
  )
  const [deployPhotoFiles, setDeployPhotoFiles] = useState<File[]>([])
  const [deployPhotoInputKey, setDeployPhotoInputKey] = useState(0)
  const [isSubmittingDeploy, setIsSubmittingDeploy] = useState(false)

  const debouncedDeployItemSearch = useDebouncedValue(deployItemSearch, 300)
  const debouncedDeployPersonSearch = useDebouncedValue(deployPersonSearch, 300)

  const filteredDeployableItems = useMemo(() => {
    if (!debouncedDeployItemSearch) return deployableItems
    const searchText = debouncedDeployItemSearch.toLowerCase()
    return deployableItems.filter((item) =>
      `${item.description} ${item.propertyNumber ?? ""} ${item.serialNumber ?? ""} ${item.classification?.name ?? ""}`
        .toLowerCase()
        .includes(searchText)
    )
  }, [deployableItems, debouncedDeployItemSearch])

  const filteredDeployPersons = useMemo(() => {
    const searchText = debouncedDeployPersonSearch.toLowerCase()
    if (!searchText) return accountablePersons
    return accountablePersons.filter((person) =>
      `${person.name} ${person.position} ${person.department ?? ""}`
        .toLowerCase()
        .includes(searchText)
    )
  }, [accountablePersons, debouncedDeployPersonSearch])

  const selectedDeployItem = useMemo(() => {
    if (variant === "from-detail" && lockedItem) return lockedItem
    return deployableItems.find((item) => item.id === deployForm.itemId) ?? null
  }, [variant, lockedItem, deployableItems, deployForm.itemId])

  const selectedDeployPerson = useMemo(
    () => accountablePersons.find((person) => person.id === deployForm.accountablePersonId) ?? null,
    [accountablePersons, deployForm.accountablePersonId]
  )

  const deployNeedsExpectedReturn = deployForm.issuanceStatus === "BORROWED"
  const deployAvailable = selectedDeployItem?.availableQuantity ?? 0
  const deployQtyParsed = Math.max(1, parseInt(deployForm.quantity, 10) || 1)

  const canSubmitDeploy = useMemo(() => {
    if (!deployForm.itemId || !deployForm.accountablePersonId) return false
    if (!deployForm.location.trim() || !deployForm.issuedBy.trim() || !deployForm.issuedTo.trim()) return false
    if (!deployForm.issuanceStatus || !deployForm.remarks.trim()) return false
    if (deployAvailable < 1 || deployQtyParsed < 1 || deployQtyParsed > deployAvailable) return false
    if (deployNeedsExpectedReturn && !deployForm.expectedReturn) return false
    if (deployPhotoFiles.length === 0) return false
    return true
  }, [
    deployForm.itemId,
    deployForm.accountablePersonId,
    deployForm.location,
    deployForm.issuedBy,
    deployForm.issuedTo,
    deployForm.issuanceStatus,
    deployForm.remarks,
    deployForm.expectedReturn,
    deployAvailable,
    deployQtyParsed,
    deployNeedsExpectedReturn,
    deployPhotoFiles.length,
  ])

  const resetUi = () => {
    setDeployItemComboboxOpen(false)
    setDeployPersonComboboxOpen(false)
    setDeployItemSearch("")
    setDeployPersonSearch("")
    setDeployForm(initialDeployForm(variant === "from-detail" ? lockedItem?.id : undefined))
    setDeployPhotoFiles([])
    setDeployPhotoInputKey((k) => k + 1)
  }

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setDeployPhotoFiles([])
      setDeployPhotoInputKey((k) => k + 1)
      if (variant === "from-detail" && lockedItem) {
        setDeployForm(initialDeployForm(lockedItem.id))
      } else if (variant === "from-list") {
        setDeployForm(initialDeployForm())
      }
    } else {
      resetUi()
    }
    onOpenChange(next)
  }

  const classificationLabel =
    variant === "from-detail" && lockedItem
      ? (lockedItem.classification?.name ?? "—")
      : null

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{variant === "from-list" ? "New Deployment" : "Deploy Item"}</DialogTitle>
          <DialogDescription>
            {variant === "from-list"
              ? "Deploy an item to a person or location."
              : lockedItem
                ? `Deploy "${lockedItem.description}" to a person or location.`
                : "Deploy this item to a person or location."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-3">
          {variant === "from-list" ? (
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Item</p>
              <div className="space-y-2">
                <Label>Item to Deploy *</Label>
                <Popover open={deployItemComboboxOpen} onOpenChange={setDeployItemComboboxOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={deployItemComboboxOpen}
                        className="h-11 w-full justify-between rounded-xl bg-white"
                      >
                        <span className="truncate text-left">
                          {selectedDeployItem
                            ? `${selectedDeployItem.description} — ${selectedDeployItem.propertyNumber || "No property number"}`
                            : "Search and select an item"}
                        </span>
                        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                      </Button>
                    }
                  />
                  <PopoverContent className="w-(--anchor-width) max-w-[calc(100vw-3rem)] p-0" align="start">
                    <Command>
                      <CommandInput
                        placeholder="Search by description, property no., serial no., classification..."
                        value={deployItemSearch}
                        onValueChange={setDeployItemSearch}
                      />
                      <CommandList>
                        <CommandEmpty>No serviceable items found.</CommandEmpty>
                        <CommandGroup>
                          {filteredDeployableItems.map((item) => (
                            <CommandItem
                              key={item.id}
                              value={`${item.description} ${item.propertyNumber ?? ""} ${item.serialNumber ?? ""} ${item.classification?.name ?? ""}`}
                              onSelect={() => {
                                setDeployForm((f) => ({ ...f, itemId: item.id, quantity: "1" }))
                                setDeployItemComboboxOpen(false)
                                setDeployItemSearch("")
                              }}
                            >
                              <div className="flex min-w-0 flex-col">
                                <span className="truncate font-medium">{item.description}</span>
                                <span className="truncate text-xs text-slate-500">
                                  {item.propertyNumber || "No property number"}
                                  {item.serialNumber ? ` • SN: ${item.serialNumber}` : ""}
                                </span>
                              </div>
                              <Check
                                className={cn(
                                  "ml-auto size-4",
                                  deployForm.itemId === item.id ? "opacity-100" : "opacity-0"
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

          <div className="rounded-xl border bg-slate-50/40 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Issuance</p>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Issuance Status *</Label>
                <Select
                  value={
                    deployForm.issuanceStatus === ""
                      ? ISSUANCE_STATUS_NONE
                      : deployForm.issuanceStatus
                  }
                  onValueChange={(v) =>
                    setDeployForm((f) => {
                      const next =
                        v === ISSUANCE_STATUS_NONE || v == null
                          ? ""
                          : (v as "BORROWED" | "DONATED" | "TRANSFERRED")
                      return {
                        ...f,
                        issuanceStatus: next as typeof f.issuanceStatus,
                        ...(next !== "BORROWED" ? { expectedReturn: "" } : {}),
                      }
                    })
                  }
                >
                  <SelectTrigger className="h-11 w-full justify-between rounded-xl bg-white">
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground">Status</span>
                    <span className="shrink-0 text-muted-foreground/30">·</span>
                    <SelectValue placeholder="Select issuance status">
                      {(value: string | null) => {
                        if (value === ISSUANCE_STATUS_NONE || value == null || value === "") {
                          return "Select issuance status"
                        }
                        const labels: Record<string, string> = {
                          BORROWED: "Borrowed",
                          DONATED: "Donated",
                          TRANSFERRED: "Transferred",
                        }
                        return labels[value] ?? value
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent align="start" alignItemWithTrigger={false}>
                    <SelectItem value={ISSUANCE_STATUS_NONE}>Select issuance status</SelectItem>
                    <SelectItem value="BORROWED">Borrowed</SelectItem>
                    <SelectItem value="DONATED">Donated</SelectItem>
                    <SelectItem value="TRANSFERRED">Transferred</SelectItem>
                  </SelectContent>
                </Select>
                {deployForm.issuanceStatus === "BORROWED" ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Borrowals require an expected return date so the list, dashboard, and notifications can track due
                    dates and overdue status.
                  </p>
                ) : deployForm.issuanceStatus === "TRANSFERRED" ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Transfers record a change of custody (no due date). When the item is physically back, record a
                    return from the deployment history or this item&apos;s deployment detail.
                  </p>
                ) : deployForm.issuanceStatus === "DONATED" ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Donations are issued to a recipient as a gift; this system does not use a return workflow for
                    donated deployments.
                  </p>
                ) : null}
              </div>
              {deployNeedsExpectedReturn ? (
                <div className="space-y-2">
                  <Label>Expected Return Date *</Label>
                  <Input
                    type="date"
                    value={deployForm.expectedReturn}
                    onChange={(e) => setDeployForm((f) => ({ ...f, expectedReturn: e.target.value }))}
                    className="h-11 rounded-xl bg-white"
                  />
                </div>
              ) : null}
              {selectedDeployItem ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-600">Quantity to deploy *</p>
                  <div className="flex items-center gap-3 rounded-xl border bg-white px-3 py-2.5 shadow-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{selectedDeployItem.description}</p>
                      <p className="text-xs text-slate-400">
                        {(variant === "from-detail" ? classificationLabel : selectedDeployItem.classification?.name) ??
                          "—"}{" "}
                        &bull; Available:{" "}
                        <span className="font-medium text-slate-600">{selectedDeployItem.availableQuantity}</span>
                        {selectedDeployItem.availableQuantity < selectedDeployItem.quantity && (
                          <span> / {selectedDeployItem.quantity}</span>
                        )}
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
                          disabled={deployQtyParsed <= 1}
                          onClick={() =>
                            setDeployForm((f) => ({
                              ...f,
                              quantity: String(Math.max(1, deployQtyParsed - 1)),
                            }))
                          }
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={deployForm.quantity}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^0-9]/g, "")
                            setDeployForm((f) => ({ ...f, quantity: raw }))
                          }}
                          onBlur={(e) => {
                            const v = Math.max(1, parseInt(e.target.value, 10) || 1)
                            const cap = Math.max(1, selectedDeployItem.availableQuantity)
                            setDeployForm((f) => ({ ...f, quantity: String(Math.min(v, cap)) }))
                          }}
                          className="h-7 w-10 rounded-lg px-1 text-center text-sm font-semibold"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-7 w-7 shrink-0 rounded-lg"
                          disabled={deployQtyParsed >= selectedDeployItem.availableQuantity}
                          onClick={() =>
                            setDeployForm((f) => ({
                              ...f,
                              quantity: String(
                                Math.min(deployQtyParsed + 1, selectedDeployItem.availableQuantity)
                              ),
                            }))
                          }
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border bg-slate-50/40 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Accountability</p>
            <div className="space-y-2">
              <Label>Accountable Person *</Label>
              <Popover open={deployPersonComboboxOpen} onOpenChange={setDeployPersonComboboxOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={deployPersonComboboxOpen}
                      className="h-11 w-full justify-between rounded-xl bg-white"
                    >
                      <span className="truncate text-left">
                        {selectedDeployPerson
                          ? `${selectedDeployPerson.name}${selectedDeployPerson.department ? ` — ${selectedDeployPerson.department}` : ""}`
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
                      value={deployPersonSearch}
                      onValueChange={setDeployPersonSearch}
                    />
                    <CommandList>
                      <CommandEmpty>No accountable persons found.</CommandEmpty>
                      <CommandGroup>
                        {filteredDeployPersons.map((person) => (
                          <CommandItem
                            key={person.id}
                            value={`${person.name} ${person.position} ${person.department ?? ""}`}
                            onSelect={() => {
                              setDeployForm((f) => ({ ...f, accountablePersonId: person.id }))
                              setDeployPersonComboboxOpen(false)
                              setDeployPersonSearch("")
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
                                deployForm.accountablePersonId === person.id ? "opacity-100" : "opacity-0"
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

          <div className="rounded-xl border bg-slate-50/40 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Location & parties</p>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Deployment Location *</Label>
                <Input
                  placeholder="e.g., LGU Solano"
                  value={deployForm.location}
                  onChange={(e) => setDeployForm((f) => ({ ...f, location: e.target.value }))}
                  className="h-11 rounded-xl bg-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Issued By *</Label>
                  <Input
                    placeholder="Name of issuer"
                    value={deployForm.issuedBy}
                    onChange={(e) => setDeployForm((f) => ({ ...f, issuedBy: e.target.value }))}
                    className="h-11 rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Issued To *</Label>
                  <Input
                    placeholder="Recipient name/org"
                    value={deployForm.issuedTo}
                    onChange={(e) => setDeployForm((f) => ({ ...f, issuedTo: e.target.value }))}
                    className="h-11 rounded-xl bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-slate-50/40 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Remarks</p>
            <div className="space-y-2">
              <Label>Remarks *</Label>
              <Textarea
                placeholder="Additional notes..."
                value={deployForm.remarks}
                onChange={(e) => setDeployForm((f) => ({ ...f, remarks: e.target.value }))}
              />
            </div>
          </div>

          <div className="rounded-xl border bg-slate-50/40 p-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Deployment photos *</p>
            <p className="mb-3 text-xs text-slate-500">
              Upload at least one documentation image for this deployment.
            </p>
            <Input
              key={deployPhotoInputKey}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              required
              onChange={(e) => setDeployPhotoFiles(Array.from(e.target.files ?? []))}
            />
            {deployPhotoFiles.length > 0 ? (
              <p className="mt-2 text-xs text-slate-500">{deployPhotoFiles.length} file(s) selected</p>
            ) : (
              <p className="mt-2 text-xs text-amber-700">At least one image is required.</p>
            )}
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            disabled={isSubmittingDeploy}
            onClick={() => handleOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            disabled={!canSubmitDeploy || isSubmittingDeploy}
            className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
            onClick={async () => {
              if (!canSubmitDeploy) {
                toast.error("Please fill in all required fields")
                return
              }
              if (!user) {
                toast.error(variant === "from-detail" ? "You must be signed in to deploy an item" : "Please sign in")
                return
              }
              const issuanceStatus = deployForm.issuanceStatus
              if (issuanceStatus !== "BORROWED" && issuanceStatus !== "DONATED" && issuanceStatus !== "TRANSFERRED") {
                return
              }
              const status =
                issuanceStatus === "BORROWED"
                  ? "BORROWED"
                  : issuanceStatus === "DONATED"
                    ? "DONATED"
                    : "TRANSFERRED"
              const qty = Math.min(
                Math.max(1, parseInt(deployForm.quantity, 10) || 1),
                selectedDeployItem?.availableQuantity ?? 1
              )
              try {
                setIsSubmittingDeploy(true)
                const rawCreated = await deploymentsApi.create({
                  itemId: deployForm.itemId,
                  accountablePersonId: deployForm.accountablePersonId,
                  quantity: qty,
                  deploymentDate: new Date().toISOString(),
                  deploymentLocation: deployForm.location.trim(),
                  issuedBy: deployForm.issuedBy.trim(),
                  issuedTo: deployForm.issuedTo.trim(),
                  dateIssued: new Date().toISOString(),
                  dateReceived: null,
                  dateReturned: null,
                  transferFrom: null,
                  transferTo: null,
                  issuanceStatus,
                  remarks: deployForm.remarks.trim(),
                  status,
                  expectedReturnAt:
                    issuanceStatus === "BORROWED" && deployForm.expectedReturn
                      ? new Date(deployForm.expectedReturn).toISOString()
                      : null,
                })
                const created = parseDeploymentFull(rawCreated)
                try {
                  await photosApi.upload({
                    deploymentId: created.id,
                    itemId: deployForm.itemId,
                    photoType: "DEPLOYMENT",
                    files: deployPhotoFiles,
                  })
                } catch (uploadErr) {
                  toast.error(
                    getApiErrorMessage(
                      uploadErr,
                      "Deployment was created but photos failed to upload"
                    )
                  )
                }
                await queryClient.invalidateQueries({ queryKey: ["items"] })
                await queryClient.invalidateQueries({ queryKey: ["deployments"] })
                await queryClient.invalidateQueries({ queryKey: ["items", "dashboard"] })
                await queryClient.invalidateQueries({ queryKey: ["deployments", created.id] })
                if (detailItemId) {
                  await queryClient.invalidateQueries({ queryKey: ["deployments", "item", detailItemId] })
                  await queryClient.invalidateQueries({ queryKey: ["items", detailItemId] })
                }
                toast.success(variant === "from-list" ? "Item deployed successfully" : "Item deployed successfully")
                handleOpenChange(false)
              } catch (err) {
                toast.error(
                  getApiErrorMessage(err, variant === "from-list" ? "Failed to create deployment" : "Failed to deploy item")
                )
              } finally {
                setIsSubmittingDeploy(false)
              }
            }}
          >
            {isSubmittingDeploy
              ? "Deploying…"
              : variant === "from-list"
                ? "Deploy Item"
                : "Deploy"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
