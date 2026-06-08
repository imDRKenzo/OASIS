"use client"

import { use, useState, useMemo, type ElementType, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTopLoader } from "nextjs-toploader"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import {
  ArrowLeft,
  RotateCcw,
  MapPin,
  Calendar,
  User,
  FileText,
  ImageIcon,
  ArrowRight,
  Camera,
  Trash2,
  Tag,
  Box,
  AlertTriangle,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Callout } from "@/components/ui/callout"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { deploymentsApi, usersApi, photosApi, apiBaseUrl } from "@/lib/api-client"
import {
  parseDeploymentFull,
  parseItemPhoto,
  parsePublicUser,
} from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"
import { getApiErrorMessage } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import type { ItemPhoto } from "@/types"

function toAbsolutePhotoUrl(filePath: string): string {
  if (/^https?:\/\//i.test(filePath)) return filePath
  return `${apiBaseUrl}${filePath.startsWith("/") ? "" : "/"}${filePath}`
}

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

function InfoRowCustom({
  icon: Icon,
  label,
  children,
}: {
  icon: ElementType
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </div>
  )
}

function DeploymentPhotoTile({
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
        alt={photo.caption || "Deployment photo"}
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

export default function DeploymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { start: topLoaderStart } = useTopLoader()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const canManageAssets = user?.role === "ADMIN" || user?.role === "STAFF"
  const [returnOpen, setReturnOpen] = useState(false)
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
  const [photoType, setPhotoType] = useState<
    "DEPLOYMENT" | "RETURN" | "DOCUMENTATION"
  >("DEPLOYMENT")
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [photoInputResetKey, setPhotoInputResetKey] = useState(0)
  const [photoPreview, setPhotoPreview] = useState<{
    src: string
    caption: string | null
    photoType: string
  } | null>(null)

  const { data: raw, isLoading, isError } = useQuery({
    queryKey: ["deployments", id],
    queryFn: () => deploymentsApi.get(id),
    enabled: !!id,
  })

  const { data: usersList = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await usersApi.list()).map(parsePublicUser),
  })

  const deployment = raw ? parseDeploymentFull(raw) : null
  const item = deployment?.item
  const person = deployment?.accountablePerson
  const createdBy = usersList.find((u) => u.id === deployment?.createdById)
  const category = item?.classification?.name ?? "—"
  const qty = deployment?.quantity ?? 1

  const photos = useMemo(() => {
    if (!raw || typeof raw !== "object") return []
    const o = raw as Record<string, unknown>
    const itemRaw = o.item as Record<string, unknown> | undefined
    if (!itemRaw?.photos || !Array.isArray(itemRaw.photos)) return []
    return (itemRaw.photos as unknown[])
      .map(parseItemPhoto)
      .filter((p) => p.deploymentId === id)
  }, [raw, id])

  const deploymentPhotoSections = useMemo(() => {
    const byTime = (a: ItemPhoto, b: ItemPhoto) => b.createdAt.getTime() - a.createdAt.getTime()
    return {
      deploymentDocs: photos.filter((p) => p.photoType === "DEPLOYMENT").sort(byTime),
      returnDocs: photos.filter((p) => p.photoType === "RETURN").sort(byTime),
      otherDocs: photos.filter((p) => p.photoType === "DOCUMENTATION").sort(byTime),
      otherLinked: photos.filter((p) => p.photoType === "ITEM").sort(byTime),
    }
  }, [photos])

  const recordDateFootnote = useMemo(() => {
    if (!deployment) return null
    const dayKey = (d: Date) => format(d, "yyyy-MM-dd")
    const dep = dayKey(deployment.deploymentDate)
    const iss = dayKey(deployment.dateIssued)
    const rec = deployment.dateReceived ? dayKey(deployment.dateReceived) : dep
    const bits: string[] = []
    if (iss !== dep) {
      bits.push(`Issuance on file: ${format(deployment.dateIssued, "MMMM dd, yyyy")}`)
    }
    if (deployment.dateReceived && rec !== dep) {
      bits.push(`Receipt on file: ${format(deployment.dateReceived, "MMMM dd, yyyy")}`)
    }
    return bits.length > 0 ? bits.join(" · ") : null
  }, [deployment])

  const isActive =
    deployment &&
    deployment.status !== "RETURNED" &&
    deployment.status !== "DONATED"

  const resetPhotoUploadState = () => {
    setPhotoFiles([])
    setPhotoCaption("")
    setPhotoType("DEPLOYMENT")
    setPhotoInputResetKey((k) => k + 1)
  }

  const handleUploadPhotos = async () => {
    if (!canManageAssets) {
      toast.error("Viewer accounts are read-only")
      return
    }
    if (photoFiles.length === 0) {
      toast.error("Please select at least one image")
      return
    }
    try {
      setIsUploadingPhoto(true)
      await photosApi.upload({
        deploymentId: id,
        itemId: item?.id,
        caption: photoCaption,
        photoType,
        files: photoFiles,
      })
      await queryClient.invalidateQueries({ queryKey: ["deployments", id] })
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
    try {
      await photosApi.remove(photoId)
      await queryClient.invalidateQueries({ queryKey: ["deployments", id] })
      toast.success("Photo deleted")
    } catch {
      toast.error("Failed to delete photo")
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        Loading…
      </div>
    )
  }

  if (isError || !deployment) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <p className="text-lg text-slate-500">Deployment record not found</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => {
            topLoaderStart()
            router.push("/deployment-history")
          }}
        >
          Back to deployment history
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Link href="/deployment-history">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">
              {item?.description ?? "Unknown item"}
            </h2>
            <p className="text-sm text-slate-500">{category}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3 pl-12 sm:flex-row sm:items-center">
          <StatusBadge status={deployment.status} className="w-fit text-sm" />
          {isActive && canManageAssets ? (
            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
              onClick={() => {
                setReturnRemarks("")
                setReturnPhotoFiles([])
                setReturnPhotoInputKey((k) => k + 1)
                setReturnDate(new Date().toISOString().split("T")[0])
                setReturnOpen(true)
              }}
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Mark as Returned
            </Button>
          ) : null}
        </div>
      </div>

      {deployment.status === "OVERDUE" && deployment.expectedReturnAt ? (
        <Callout
          variant="destructive"
          icon={AlertTriangle}
          title="Past expected return"
          className="border-red-200/80 bg-red-50/60 text-red-950"
        >
          This deployment is marked overdue because the expected return date (
          {format(deployment.expectedReturnAt, "MMMM dd, yyyy")}) has passed and the item has not
          been returned.
        </Callout>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <Card className="rounded-xl lg:col-span-2 min-h-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
            <CardTitle className="text-lg">Deployment Information</CardTitle>
            {item?.id ? (
              <Link
                href={`/inventory/${item.id}`}
                className="shrink-0 text-sm font-medium text-blue-600 underline-offset-4 hover:underline"
              >
                View item record
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-8">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Item
              </p>
              <div className="rounded-lg border border-border/80 bg-slate-50/30 p-4">
                <p className="font-medium text-slate-900">{item?.description ?? "—"}</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                  {item?.classification?.name ? <span>{item.classification.name}</span> : null}
                  {item?.article ? <span>Article: {item.article}</span> : null}
                </div>
              </div>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Issuance
              </p>
              <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
                <InfoRowCustom icon={Tag} label="Issuance type">
                  <StatusBadge status={deployment.issuanceStatus} />
                </InfoRowCustom>
                <InfoRow
                  icon={Box}
                  label="Quantity"
                  value={`${qty} unit${qty !== 1 ? "s" : ""}`}
                />
                {deployment.issuanceStatus === "BORROWED" ? (
                  <InfoRow
                    icon={Calendar}
                    label="Expected return"
                    value={
                      deployment.expectedReturnAt
                        ? format(deployment.expectedReturnAt, "MMMM dd, yyyy")
                        : "Not set (required when creating a borrowed deployment)"
                    }
                  />
                ) : deployment.expectedReturnAt ? (
                  <InfoRow
                    icon={Calendar}
                    label="Expected return"
                    value={format(deployment.expectedReturnAt, "MMMM dd, yyyy")}
                  />
                ) : null}
                <div className="sm:col-span-2">
                  <InfoRowCustom icon={Calendar} label="Date returned">
                    {deployment.dateReturned ? (
                      <p className="text-sm font-medium text-slate-900">
                        {format(deployment.dateReturned, "MMMM dd, yyyy")}
                      </p>
                    ) : (
                      <Badge variant="outline" className="border-orange-200 bg-orange-50 text-orange-700">
                        Ongoing
                      </Badge>
                    )}
                  </InfoRowCustom>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Accountability
              </p>
              {person ? (
                <div className="rounded-lg border border-border/80 p-4">
                  <p className="text-xs text-slate-500">Accountable person</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{person.name}</p>
                  {person.position ? (
                    <p className="text-xs text-slate-500">{person.position}</p>
                  ) : null}
                  {person.department ? (
                    <p className="text-xs text-slate-400">{person.department}</p>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                  No accountable person assigned
                </p>
              )}
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Location & parties
              </p>
              <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
                <InfoRow icon={MapPin} label="Deployment location" value={deployment.deploymentLocation} />
                <InfoRow icon={User} label="Issued by" value={deployment.issuedBy} />
                <InfoRow icon={User} label="Issued to" value={deployment.issuedTo} />
              </div>
            </div>

            {(deployment.transferFrom || deployment.transferTo) ? (
              <div className="border-t pt-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Transfer
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium">
                    {deployment.transferFrom ?? "—"}
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 ring-1 ring-slate-200">
                    {deployment.transferTo ?? "—"}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="border-t pt-6">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Record date
              </p>
              <p className="mb-3 text-xs text-slate-500">
                Automatically set when this deployment is saved. Issuance normally matches this date; a short note
                appears only if issuance or receipt on file uses a different calendar day.
              </p>
              <InfoRow
                icon={Calendar}
                label="Deployment date"
                value={format(deployment.deploymentDate, "MMMM dd, yyyy")}
              />
              {recordDateFootnote ? (
                <p className="mt-2 text-xs text-slate-600">{recordDateFootnote}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl self-start w-full min-h-0 max-w-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <div className="min-w-0">
              <CardTitle className="text-lg">Photos</CardTitle>
              {photos.length > 0 ? (
                <p className="mt-0.5 text-xs text-slate-500">
                  {photos.length} image{photos.length === 1 ? "" : "s"}
                </p>
              ) : null}
            </div>
            {canManageAssets ? (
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
                    {deploymentPhotoSections.deploymentDocs.length > 0 ? (
                      <section className="space-y-3">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">Deployment documentation</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Images captured when this deployment was recorded.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {deploymentPhotoSections.deploymentDocs.map((photo) => (
                            <DeploymentPhotoTile
                              key={photo.id}
                              photo={photo}
                              canMutate={canManageAssets}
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
                    {deploymentPhotoSections.returnDocs.length > 0 ? (
                      <section
                        className={cn(
                          "space-y-3",
                          deploymentPhotoSections.deploymentDocs.length > 0 &&
                            "border-t border-slate-200/80 pt-8",
                        )}
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">Return documentation</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Photos uploaded when this deployment was marked returned.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {deploymentPhotoSections.returnDocs.map((photo) => (
                            <DeploymentPhotoTile
                              key={photo.id}
                              photo={photo}
                              canMutate={canManageAssets}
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
                    {deploymentPhotoSections.otherDocs.length > 0 ? (
                      <section
                        className={cn(
                          "space-y-3",
                          (deploymentPhotoSections.deploymentDocs.length > 0 ||
                            deploymentPhotoSections.returnDocs.length > 0) &&
                            "border-t border-slate-200/80 pt-8",
                        )}
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">Other documentation</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Extra deployment-linked images (documentation type).
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {deploymentPhotoSections.otherDocs.map((photo) => (
                            <DeploymentPhotoTile
                              key={photo.id}
                              photo={photo}
                              canMutate={canManageAssets}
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
                    {deploymentPhotoSections.otherLinked.length > 0 ? (
                      <section
                        className={cn(
                          "space-y-3",
                          (deploymentPhotoSections.deploymentDocs.length > 0 ||
                            deploymentPhotoSections.returnDocs.length > 0 ||
                            deploymentPhotoSections.otherDocs.length > 0) &&
                            "border-t border-slate-200/80 pt-8",
                        )}
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">Item-tagged (linked)</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Item-type photos also tied to this deployment (unusual).
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {deploymentPhotoSections.otherLinked.map((photo) => (
                            <DeploymentPhotoTile
                              key={photo.id}
                              photo={photo}
                              canMutate={canManageAssets}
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

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Remarks</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-3 py-1">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-sm text-slate-700">{deployment.remarks ?? "No remarks"}</p>
              <p className="mt-3 text-xs text-slate-400">
                Created by {createdBy?.name ?? "—"} on {format(deployment.createdAt, "MMMM dd, yyyy")}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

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
              {photoPreview?.caption || photoPreview?.photoType || "Deployment photo"}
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

      {canManageAssets ? <Dialog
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
            <DialogDescription>Add documentation images for this deployment.</DialogDescription>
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
              <Select value={photoType} onValueChange={(v) => setPhotoType(v as "DEPLOYMENT" | "RETURN" | "DOCUMENTATION")}>
                <SelectTrigger className="h-11 w-full rounded-xl bg-white">
                  <SelectValue>{(v: string | null) => { const m: Record<string,string> = { DEPLOYMENT:"Deployment", RETURN:"Return", DOCUMENTATION:"Documentation" }; return v ? (m[v] ?? v) : null; }}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DEPLOYMENT">Deployment</SelectItem>
                  <SelectItem value="RETURN">Return</SelectItem>
                  <SelectItem value="DOCUMENTATION">Documentation</SelectItem>
                </SelectContent>
              </Select>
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

      {canManageAssets ? (
        <Dialog
          open={returnOpen}
          onOpenChange={(open) => {
            setReturnOpen(open)
            if (!open) {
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
                onClick={() => setReturnOpen(false)}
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
                onClick={async () => {
                  if (!canManageAssets) {
                    toast.error("Viewer accounts are read-only")
                    return
                  }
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
                    await deploymentsApi.update(id, {
                      dateReturned: new Date(returnDate).toISOString(),
                      status: "RETURNED",
                      remarks: returnRemarks.trim(),
                    })
                    try {
                      await photosApi.upload({
                        deploymentId: id,
                        itemId: deployment.itemId,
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
                      queryKey: ["deployments", id],
                    })
                    await queryClient.invalidateQueries({ queryKey: ["items"] })
                    await queryClient.invalidateQueries({
                      queryKey: ["items", "dashboard"],
                    })
                    toast.success("Item marked as returned")
                    setReturnOpen(false)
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
