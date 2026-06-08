"use client"

import { use, useState, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTopLoader } from "nextjs-toploader"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRightLeft,
  Camera,
  Rocket,
  RotateCcw,
  ImageIcon,
  Calendar,
  MapPin,
  Hash,
  Tag,
  User,
  Box,
  ChevronsUpDown,
  Check,
  Archive,
  Trash2,
  ChevronRight,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/status-badge"
import { Callout } from "@/components/ui/callout"
import { DeployItemDialog } from "@/components/deploy-item-dialog"
import {
  itemsApi,
  deploymentsApi,
  usersApi,
  accountablePersonsApi,
  photosApi,
  apiBaseUrl,
} from "@/lib/api-client"
import {
  parseItemWithClassification,
  parseDeploymentFull,
  parseItemPhoto,
  parsePublicUser,
  parseAccountablePerson,
  parseItemAccountabilityWithRelations,
} from "@/lib/api-mappers"
import { cn } from "@/lib/utils"
import { getApiErrorMessage } from "@/lib/api-error"
import { useAuth } from "@/hooks/use-auth"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import type { ElementType } from "react"
import type { ItemPhoto } from "@/types"

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: ElementType
  label: string
  value: string | null | undefined
}) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm font-medium text-slate-900">{value ?? "—"}</p>
      </div>
    </div>
  )
}

function InventoryPhotoTile({
  photo,
  canMutate,
  onPreview,
  onDelete,
}: {
  photo: ItemPhoto
  canMutate: boolean
  onPreview: () => void
  onDelete: () => void
}) {
  return (
    <div
      className="group relative cursor-pointer overflow-hidden rounded-lg border bg-slate-100"
      onClick={onPreview}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onPreview()
        }
      }}
    >
      <img
        src={toAbsolutePhotoUrl(photo.filePath)}
        alt={photo.caption || "Item photo"}
        className="h-24 w-full object-cover"
        loading="lazy"
      />
      {canMutate ? (
        <button
          type="button"
          className="absolute right-1.5 top-1.5 rounded-md bg-black/60 p-1 text-white transition hover:bg-black/80"
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
          title="Delete photo"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 p-2">
        <Badge variant="secondary" className="text-[10px]">
          {photo.photoType}
        </Badge>
        {photo.caption ? (
          <p className="mt-1 truncate text-[10px] text-white">{photo.caption}</p>
        ) : null}
      </div>
    </div>
  )
}

function toAbsolutePhotoUrl(filePath: string): string {
  if (/^https?:\/\//i.test(filePath)) return filePath
  return `${apiBaseUrl}${filePath.startsWith("/") ? "" : "/"}${filePath}`
}

export default function ItemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { start: topLoaderStart } = useTopLoader()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const isAdmin = user?.role === "ADMIN"
  const canManageAssets = user?.role === "ADMIN" || user?.role === "STAFF"
  const [deployOpen, setDeployOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferPersonComboboxOpen, setTransferPersonComboboxOpen] = useState(false)
  const [transferPersonSearch, setTransferPersonSearch] = useState("")
  const [transferPersonId, setTransferPersonId] = useState("")
  const [transferNote, setTransferNote] = useState("")
  const [returnDeploymentId, setReturnDeploymentId] = useState<string | null>(null)
  const [returnDate, setReturnDate] = useState(
    () => new Date().toISOString().split("T")[0]
  )
  const [returnRemarks, setReturnRemarks] = useState("")
  const [returnPhotoFiles, setReturnPhotoFiles] = useState<File[]>([])
  const [returnPhotoInputKey, setReturnPhotoInputKey] = useState(0)
  const [isConfirmingReturn, setIsConfirmingReturn] = useState(false)
  const [photoUploadOpen, setPhotoUploadOpen] = useState(false)
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [photoCaption, setPhotoCaption] = useState("")
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [photoInputResetKey, setPhotoInputResetKey] = useState(0)
  const [photoPreview, setPhotoPreview] = useState<{
    src: string
    caption: string | null
    photoType: string
  } | null>(null)

  const { data: rawItem, isLoading, isError } = useQuery({
    queryKey: ["items", id],
    queryFn: () => itemsApi.get(id),
    enabled: !!id,
  })

  const { data: deployments = [] } = useQuery({
    queryKey: ["deployments", "item", id],
    queryFn: async () => {
      const rows = await deploymentsApi.list({ itemId: id })
      return rows.map(parseDeploymentFull)
    },
    enabled: !!id && !!rawItem,
  })

  const { data: usersList = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await usersApi.list()).map(parsePublicUser),
  })

  const { data: accountablePersons = [] } = useQuery({
    queryKey: ["accountable-persons"],
    queryFn: async () =>
      (await accountablePersonsApi.list()).map(parseAccountablePerson),
  })

  const item = useMemo(
    () => (rawItem ? parseItemWithClassification(rawItem) : null),
    [rawItem]
  )

  const canMutateItem = Boolean(canManageAssets && item && !item.discardedAt)

  const photos = useMemo(() => {
    if (!rawItem || typeof rawItem !== "object") return []
    const o = rawItem as Record<string, unknown>
    if (!Array.isArray(o.photos)) return []
    return o.photos.map(parseItemPhoto)
  }, [rawItem])

  const photoSections = useMemo(() => {
    const sorted = [...photos].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    const itemPhotos = sorted.filter((p) => p.photoType === "ITEM")
    const nonItem = sorted.filter((p) => p.photoType !== "ITEM")
    const byDep = new Map<string, ItemPhoto[]>()
    const otherPhotos: ItemPhoto[] = []
    for (const p of nonItem) {
      if (p.deploymentId) {
        const list = byDep.get(p.deploymentId) ?? []
        list.push(p)
        byDep.set(p.deploymentId, list)
      } else {
        otherPhotos.push(p)
      }
    }
    const typeOrder = (t: ItemPhoto["photoType"]) =>
      t === "DEPLOYMENT" ? 0 : t === "RETURN" ? 1 : t === "DOCUMENTATION" ? 2 : 99
    const sortDeploymentPhotos = (arr: ItemPhoto[]) =>
      [...arr].sort(
        (a, b) =>
          typeOrder(a.photoType) - typeOrder(b.photoType) ||
          b.createdAt.getTime() - a.createdAt.getTime(),
      )
    const deploymentGroups = Array.from(byDep.entries())
      .map(([deploymentId, depPhotos]) => {
        const d = deployments.find((x) => x.id === deploymentId)
        return {
          deploymentId,
          href: `/deployment-history/${deploymentId}` as const,
          subtitle: d
            ? `${d.issuedTo} · ${format(d.deploymentDate, "MMM d, yyyy")} · ${d.issuanceStatus}`
            : "Deployment on file",
          photos: sortDeploymentPhotos(depPhotos),
        }
      })
      .sort((a, b) => {
        const da = deployments.find((x) => x.id === a.deploymentId)?.deploymentDate.getTime() ?? 0
        const db = deployments.find((x) => x.id === b.deploymentId)?.deploymentDate.getTime() ?? 0
        return db - da
      })
    return {
      itemPhotos,
      deploymentGroups,
      otherPhotos: sortDeploymentPhotos(otherPhotos),
    }
  }, [photos, deployments])

  const accountabilityHistory = useMemo(() => {
    if (!rawItem || typeof rawItem !== "object") return []
    const o = rawItem as Record<string, unknown>
    if (!Array.isArray(o.accountabilityHistory)) return []
    return o.accountabilityHistory.map(parseItemAccountabilityWithRelations)
  }, [rawItem])

  const category = item?.classification?.name ?? "—"
  const addedByName =
    usersList.find((u) => u.id === item?.addedById)?.name ?? "—"
  const accountablePersonLabel = item?.accountablePerson
    ? `${item.accountablePerson.name}${item.accountablePerson.department ? ` — ${item.accountablePerson.department}` : ""}`
    : "—"

  const debouncedTransferPersonSearch = useDebouncedValue(transferPersonSearch, 300)

  const filteredTransferPersons = useMemo(() => {
    const searchText = debouncedTransferPersonSearch.toLowerCase()
    if (!searchText) return accountablePersons
    return accountablePersons.filter((person) =>
      `${person.name} ${person.position} ${person.department ?? ""}`
        .toLowerCase()
        .includes(searchText)
    )
  }, [accountablePersons, debouncedTransferPersonSearch])

  const selectedTransferPerson = useMemo(
    () => accountablePersons.find((person) => person.id === transferPersonId) ?? null,
    [accountablePersons, transferPersonId]
  )

  const canTransferAccountability =
    !!transferPersonId && transferPersonId !== item?.accountablePersonId

  const resetPhotoUploadState = () => {
    setPhotoFiles([])
    setPhotoCaption("")
    setPhotoInputResetKey((k) => k + 1)
  }

  const handleUploadPhotos = async () => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (item?.discardedAt) {
      toast.error("This item is discarded. Restore it before uploading photos.")
      return
    }
    if (photoFiles.length === 0) {
      toast.error("Please select at least one image")
      return
    }
    try {
      setIsUploadingPhoto(true)
      await photosApi.upload({
        itemId: id,
        caption: photoCaption,
        photoType: "ITEM",
        files: photoFiles,
      })
      await queryClient.invalidateQueries({ queryKey: ["items", id] })
      toast.success(`${photoFiles.length} photo(s) uploaded`)
      setPhotoUploadOpen(false)
      resetPhotoUploadState()
    } catch {
      toast.error("Failed to upload photo(s)")
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  const handleDeletePhoto = async (photoId: string) => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (item?.discardedAt) {
      toast.error("This item is discarded. Restore it before deleting photos.")
      return
    }
    try {
      await photosApi.remove(photoId)
      await queryClient.invalidateQueries({ queryKey: ["items", id] })
      toast.success("Photo deleted")
    } catch {
      toast.error("Failed to delete photo")
    }
  }

  const handleRestoreItem = async () => {
    if (!isAdmin || !item) return
    try {
      await itemsApi.restore(item.id)
      await queryClient.invalidateQueries({ queryKey: ["items", id] })
      await queryClient.invalidateQueries({ queryKey: ["items"] })
      toast.success("Item restored to active inventory")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to restore item"))
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        Loading…
      </div>
    )
  }

  if (isError || !item) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <p className="text-lg text-slate-500">Item not found</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => {
            topLoaderStart()
            router.push("/inventory")
          }}
        >
          Back to Inventory
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {item.discardedAt ? (
        <Callout
          icon={Archive}
          title="This item is discarded"
          className="border-amber-200/80 bg-amber-50/50 text-foreground"
        >
          <p className="text-sm text-muted-foreground">
            It is hidden from active inventory, reports, and deployment pickers until an Admin restores it.
          </p>
          {isAdmin ? (
            <Button className="mt-3" onClick={() => void handleRestoreItem()}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Restore to active inventory
            </Button>
          ) : null}
        </Callout>
      ) : null}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Link href="/inventory">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">{item.description}</h2>
            <p className="text-sm text-slate-500">{category}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3 pl-12 sm:flex-row sm:items-center">
          <StatusBadge status={item.status} className="w-fit text-sm" />
          {canMutateItem && item.status === "SERVICEABLE" && item.availableQuantity >= 1 && (
            <Button className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto" onClick={() => setDeployOpen(true)}>
              <Rocket className="mr-2 h-4 w-4" /> Deploy this Item
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Item Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-x-8 gap-y-1 grid-cols-1 sm:grid-cols-2">
              <InfoRow icon={Tag} label="Article" value={item.article} />
              <InfoRow icon={Hash} label="Serial Number" value={item.serialNumber} />
              <InfoRow icon={Hash} label="Property Number" value={item.propertyNumber} />
              <InfoRow icon={Box} label="Unit of Measure" value={item.unitOfMeasure} />
              <InfoRow icon={Tag} label="Unit Value" value={item.unitValue ? `₱${item.unitValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}` : null} />
              <InfoRow icon={Box} label="Quantity" value={item.quantity.toString()} />
              <InfoRow icon={Calendar} label="Delivery Date" value={format(item.deliveryDate, "MMMM dd, yyyy")} />
              <InfoRow icon={Calendar} label="Date Issued" value={format(item.dateIssued, "MMMM dd, yyyy")} />
              <InfoRow icon={MapPin} label="Location" value={item.location} />
              <InfoRow icon={User} label="Accountable Person" value={accountablePersonLabel} />
              <InfoRow icon={User} label="Added By" value={addedByName} />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl self-start w-full min-h-0 max-w-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <div className="min-w-0">
              <CardTitle className="text-lg">Photos</CardTitle>
              {photos.length > 0 ? (
                <p className="mt-0.5 text-xs text-slate-500">{photos.length} image{photos.length === 1 ? "" : "s"}</p>
              ) : null}
            </div>
            {canMutateItem ? (
              <Button variant="outline" size="sm" onClick={() => setPhotoUploadOpen(true)}>
                <Camera className="mr-2 h-4 w-4" /> Upload
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="pt-0">
            {photos.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center rounded-lg border-2 border-dashed text-slate-400">
                <ImageIcon className="mb-2 h-8 w-8" />
                <p className="text-sm">No photos yet</p>
              </div>
            ) : (
              <>
                {photos.length >= 9 ? (
                  <p className="mb-2 text-xs text-slate-500">
                    Scroll inside the gallery below when there are many images.
                  </p>
                ) : null}
                <div
                  className={cn(
                    "max-h-[min(26rem,45vh)] overflow-y-auto overflow-x-hidden overscroll-y-contain rounded-xl border border-slate-200/70 bg-slate-50/40 p-3 sm:max-h-[min(32rem,52vh)] sm:p-4",
                    "[scrollbar-gutter:stable]",
                  )}
                >
              <div className="space-y-8 pr-0.5">
                {photoSections.itemPhotos.length > 0 ? (
                  <section className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Item documentation</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Photos saved with this inventory record (item / property documentation).
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {photoSections.itemPhotos.map((photo) => (
                        <InventoryPhotoTile
                          key={photo.id}
                          photo={photo}
                          canMutate={canMutateItem}
                          onPreview={() =>
                            setPhotoPreview({
                              src: toAbsolutePhotoUrl(photo.filePath),
                              caption: photo.caption,
                              photoType: photo.photoType,
                            })
                          }
                          onDelete={() => void handleDeletePhoto(photo.id)}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}
                {photoSections.deploymentGroups.map((group, idx) => (
                  <section
                    key={group.deploymentId}
                    className={cn(
                      "space-y-3",
                      (photoSections.itemPhotos.length > 0 || idx > 0) &&
                        "border-t border-slate-200/80 pt-8",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900">Deployment</h3>
                        <p className="mt-0.5 text-xs text-slate-600">{group.subtitle}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Deployment, return, and related documentation for this issuance.
                        </p>
                      </div>
                      <Link
                        href={group.href}
                        className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[#005cb9] hover:text-[#004a97]"
                      >
                        Open record
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {group.photos.map((photo) => (
                        <InventoryPhotoTile
                          key={photo.id}
                          photo={photo}
                          canMutate={canMutateItem}
                          onPreview={() =>
                            setPhotoPreview({
                              src: toAbsolutePhotoUrl(photo.filePath),
                              caption: photo.caption,
                              photoType: photo.photoType,
                            })
                          }
                          onDelete={() => void handleDeletePhoto(photo.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
                {photoSections.otherPhotos.length > 0 ? (
                  <section
                    className={cn(
                      "space-y-3",
                      (photoSections.itemPhotos.length > 0 || photoSections.deploymentGroups.length > 0) &&
                        "border-t border-slate-200/80 pt-8",
                    )}
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Other</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Non-item photos not linked to a deployment record (unusual; shown for completeness).
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {photoSections.otherPhotos.map((photo) => (
                        <InventoryPhotoTile
                          key={photo.id}
                          photo={photo}
                          canMutate={canMutateItem}
                          onPreview={() =>
                            setPhotoPreview({
                              src: toAbsolutePhotoUrl(photo.filePath),
                              caption: photo.caption,
                              photoType: photo.photoType,
                            })
                          }
                          onDelete={() => void handleDeletePhoto(photo.id)}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </div>
            </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={!!photoPreview}
        onOpenChange={(open) => {
          if (!open) setPhotoPreview(null)
        }}
      >
        <DialogContent className="max-h-[92vh] w-[96vw] max-w-[96vw] overflow-y-auto p-3 sm:p-4">
          <DialogHeader>
            <DialogTitle>Photo Preview</DialogTitle>
            <DialogDescription>
              {photoPreview?.caption || photoPreview?.photoType || "Item photo"}
            </DialogDescription>
          </DialogHeader>
          {photoPreview ? (
            <div className="flex items-center justify-center rounded-lg bg-slate-100 p-2">
              <img
                src={photoPreview.src}
                alt={photoPreview.caption || "Photo preview"}
                className="max-h-[75vh] w-auto max-w-full rounded-md object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {canMutateItem ? <Dialog
        open={photoUploadOpen}
        onOpenChange={(open) => {
          setPhotoUploadOpen(open)
          if (!open && !isUploadingPhoto) {
            resetPhotoUploadState()
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Upload Photos</DialogTitle>
            <DialogDescription>Add documentation images for this item.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Photos *</p>
              <p className="mb-3 text-xs text-slate-500">Jpg, png, or webp. Up to 10MB per file.</p>
              <Input
                key={photoInputResetKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? [])
                  setPhotoFiles(files)
                }}
              />
              {photoFiles.length > 0 ? (
                <p className="mt-2 text-xs text-slate-500">{photoFiles.length} file(s) selected</p>
              ) : null}
            </div>
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Photo type</p>
              <p className="rounded-xl border bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm">Item</p>
            </div>
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Caption</p>
              <div className="space-y-2">
                <Label>Caption (optional)</Label>
                <Textarea
                  placeholder="Add a short caption..."
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setPhotoUploadOpen(false)}
              disabled={isUploadingPhoto}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
              onClick={() => void handleUploadPhotos()}
              disabled={isUploadingPhoto || photoFiles.length === 0}
            >
              {isUploadingPhoto ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Accountability</CardTitle>
          {canMutateItem ? (
            <Button variant="outline" size="sm" onClick={() => setTransferOpen(true)}>
              <ArrowRightLeft className="mr-2 h-4 w-4" /> Transfer
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border/80 p-4">
            <p className="text-xs text-slate-500">Current accountable person</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {accountablePersonLabel}
            </p>
            {item.accountablePerson?.position ? (
              <p className="text-xs text-slate-500">
                {item.accountablePerson.position}
              </p>
            ) : null}
          </div>

          <div className="mt-4">
            {accountabilityHistory.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">No accountability history yet</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table className="min-w-[700px]">
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Date Assigned</TableHead>
                      <TableHead>Accountable Person</TableHead>
                      <TableHead>Assigned By</TableHead>
                      <TableHead>Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accountabilityHistory.map((entry) => (
                      <TableRow key={entry.id} className="hover:bg-slate-50">
                        <TableCell className="text-sm">
                          {format(entry.assignedAt, "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {entry.accountablePerson?.name ?? "—"}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {entry.assignedBy?.name ?? "—"}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {entry.note ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Deployment History</CardTitle>
        </CardHeader>
        <CardContent>
          {deployments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No deployment records</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[800px]">
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Issued To</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Date Issued</TableHead>
                    <TableHead>Date Returned</TableHead>
                    <TableHead>Issuance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Accountable Person</TableHead>
                    <TableHead className="text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deployments.map((dep) => (
                    <TableRow key={dep.id} className="hover:bg-slate-50">
                      <TableCell className="font-medium">{dep.issuedTo}</TableCell>
                      <TableCell className="text-sm text-slate-600">{dep.deploymentLocation}</TableCell>
                      <TableCell className="text-sm">{format(dep.dateIssued, "MMM dd, yyyy")}</TableCell>
                      <TableCell className="text-sm">
                        {dep.dateReturned ? format(dep.dateReturned, "MMM dd, yyyy") : (
                          <Badge variant="outline" className="border-orange-200 bg-orange-50 text-orange-700">Ongoing</Badge>
                        )}
                      </TableCell>
                      <TableCell><StatusBadge status={dep.issuanceStatus} /></TableCell>
                      <TableCell><StatusBadge status={dep.status} /></TableCell>
                      <TableCell className="text-sm">{dep.accountablePerson?.name ?? "—"}</TableCell>
                      <TableCell className="text-center">
                        {canMutateItem && dep.status !== "RETURNED" && dep.status !== "DONATED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReturnRemarks("")
                              setReturnPhotoFiles([])
                              setReturnPhotoInputKey((k) => k + 1)
                              setReturnDate(new Date().toISOString().split("T")[0])
                              setReturnDeploymentId(dep.id)
                            }}
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Return
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {canMutateItem ? (
        <DeployItemDialog
          open={deployOpen}
          onOpenChange={setDeployOpen}
          variant="from-detail"
          lockedItem={item}
          deployableItems={item.status === "SERVICEABLE" && item.availableQuantity >= 1 ? [item] : []}
          accountablePersons={accountablePersons}
          detailItemId={id}
        />
      ) : null}

      {canMutateItem ? (
        <Dialog
          open={transferOpen}
          onOpenChange={(open) => {
            setTransferOpen(open)
            if (!open) {
              setTransferPersonComboboxOpen(false)
              setTransferPersonSearch("")
              setTransferPersonId("")
              setTransferNote("")
            }
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Transfer Accountability</DialogTitle>
              <DialogDescription>
                Assign this item to a new accountable person.
              </DialogDescription>
            </DialogHeader>
            <p className="text-xs text-slate-500">Fields marked with * are required.</p>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Accountable Person *</Label>
                <Popover
                  open={transferPersonComboboxOpen}
                  onOpenChange={setTransferPersonComboboxOpen}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={transferPersonComboboxOpen}
                        className="w-full justify-between"
                      >
                        <span className="truncate text-left">
                          {selectedTransferPerson
                            ? `${selectedTransferPerson.name}${selectedTransferPerson.department ? ` — ${selectedTransferPerson.department}` : ""}`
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
                        value={transferPersonSearch}
                        onValueChange={setTransferPersonSearch}
                      />
                      <CommandList>
                        <CommandEmpty>No accountable persons found.</CommandEmpty>
                        <CommandGroup>
                          {filteredTransferPersons.map((person) => (
                            <CommandItem
                              key={person.id}
                              value={`${person.name} ${person.position} ${person.department ?? ""}`}
                              onSelect={() => {
                                setTransferPersonId(person.id)
                                setTransferPersonComboboxOpen(false)
                                setTransferPersonSearch("")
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
                                  transferPersonId === person.id ? "opacity-100" : "opacity-0"
                                )}
                              />
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {transferPersonId && transferPersonId === item.accountablePersonId ? (
                  <p className="text-xs text-amber-600">
                    This person is already assigned.
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label>Note (optional)</Label>
                <Textarea
                  placeholder="Add a reason for the transfer..."
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                onClick={() => setTransferOpen(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                disabled={!canTransferAccountability}
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
                onClick={async () => {
                  if (!canTransferAccountability) {
                    toast.error("Please select a new accountable person")
                    return
                  }
                  try {
                    await itemsApi.transferAccountability(item.id, {
                      accountablePersonId: transferPersonId,
                      note: transferNote.trim() ? transferNote.trim() : null,
                    })
                    await queryClient.invalidateQueries({ queryKey: ["items", id] })
                    await queryClient.invalidateQueries({ queryKey: ["items"] })
                    toast.success("Accountability transferred")
                    setTransferOpen(false)
                  } catch {
                    toast.error("Failed to transfer accountability")
                  }
                }}
              >
                Transfer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {canMutateItem ? (
        <Dialog
          open={!!returnDeploymentId}
          onOpenChange={(open) => {
            if (!open) {
              setReturnDeploymentId(null)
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
                onClick={() => setReturnDeploymentId(null)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
                disabled={
                  isConfirmingReturn ||
                  !returnRemarks.trim() ||
                  returnPhotoFiles.length === 0 ||
                  !returnDeploymentId
                }
                onClick={async () => {
                  if (!returnDeploymentId) return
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
                    await deploymentsApi.update(returnDeploymentId, {
                      dateReturned: new Date(returnDate).toISOString(),
                      status: "RETURNED",
                      remarks: returnRemarks.trim(),
                    })
                    try {
                      await photosApi.upload({
                        deploymentId: returnDeploymentId,
                        itemId: id,
                        photoType: "RETURN",
                        files: returnPhotoFiles,
                      })
                    } catch (uploadErr) {
                      toast.error(
                        getApiErrorMessage(
                          uploadErr,
                          "Return was recorded but photos failed to upload"
                        )
                      )
                    }
                    await queryClient.invalidateQueries({ queryKey: ["deployments"] })
                    await queryClient.invalidateQueries({
                      queryKey: ["deployments", returnDeploymentId],
                    })
                    await queryClient.invalidateQueries({
                      queryKey: ["deployments", "item", id],
                    })
                    await queryClient.invalidateQueries({ queryKey: ["items", id] })
                    await queryClient.invalidateQueries({ queryKey: ["items"] })
                    await queryClient.invalidateQueries({
                      queryKey: ["items", "dashboard"],
                    })
                    toast.success("Item marked as returned")
                    setReturnDeploymentId(null)
                  } catch {
                    toast.error("Failed to update deployment")
                  } finally {
                    setIsConfirmingReturn(false)
                  }
                }}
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
