"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/hooks/use-auth"
import { apiBaseUrl, authApi, usersApi } from "@/lib/api-client"
import type { ActiveSession } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import Cropper, { type Area, type Point } from "react-easy-crop"
import { toast } from "sonner"
import { AtSign, Building2, Camera, KeyRound, Laptop, LogOut, Save, Shield, Smartphone, UserRound } from "lucide-react"
import { formatPH } from "@/lib/date"

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function getSessionDeviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Unknown device"
  const ua = userAgent.toLowerCase()
  if (ua.includes("mobile") || ua.includes("android") || ua.includes("iphone")) {
    return "Mobile device"
  }
  return "Desktop device"
}

function formatSessionDate(value: Date): string {
  return formatPH(value, "MMM d, yyyy 'at' h:mm a")
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("Failed to load image for cropping"))
    image.src = src
  })
}

async function createCroppedAvatarFile(
  imageSrc: string,
  cropArea: Area,
  originalName: string
): Promise<File> {
  const image = await loadImage(imageSrc)
  const canvas = document.createElement("canvas")
  const outputSize = 512
  canvas.width = outputSize
  canvas.height = outputSize

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    throw new Error("Failed to prepare image editor")
  }

  ctx.drawImage(
    image,
    cropArea.x,
    cropArea.y,
    cropArea.width,
    cropArea.height,
    0,
    0,
    outputSize,
    outputSize
  )

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result)
      } else {
        reject(new Error("Unable to generate cropped image"))
      }
    }, "image/jpeg", 0.92)
  })

  const cleanedName = originalName.replace(/\.[^/.]+$/, "")
  return new File([blob], `${cleanedName}-avatar.jpg`, { type: "image/jpeg" })
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const [name, setName] = useState(user?.name ?? "")
  const [username, setUsername] = useState(user?.username ?? "")
  const [password, setPassword] = useState("")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarCropSource, setAvatarCropSource] = useState<string | null>(null)
  const [avatarCropName, setAvatarCropName] = useState<string>("avatar")
  const [isCropDialogOpen, setIsCropDialogOpen] = useState(false)
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [isApplyingCrop, setIsApplyingCrop] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [sessions, setSessions] = useState<ActiveSession[]>([])
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const [isSessionsLoading, setIsSessionsLoading] = useState(false)
  const [isLoggingOutOthers, setIsLoggingOutOthers] = useState(false)

  const currentAvatarSrc = useMemo(() => {
    if (!user?.avatarPath) return undefined
    return `${apiBaseUrl}${user.avatarPath.startsWith("/") ? "" : "/"}${user.avatarPath}`
  }, [user?.avatarPath])

  const selectedAvatarPreview = useMemo(() => {
    if (!avatarFile) return undefined
    return URL.createObjectURL(avatarFile)
  }, [avatarFile])

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setUsername(user.username)
  }, [user])

  useEffect(() => {
    return () => {
      if (selectedAvatarPreview) {
        URL.revokeObjectURL(selectedAvatarPreview)
      }
    }
  }, [selectedAvatarPreview])

  useEffect(() => {
    return () => {
      if (avatarCropSource) {
        URL.revokeObjectURL(avatarCropSource)
      }
    }
  }, [avatarCropSource])

  useEffect(() => {
    if (!user) {
      setSessions([])
      setSessionsError(null)
      return
    }

    let mounted = true

    const loadSessions = async () => {
      try {
        setIsSessionsLoading(true)
        setSessionsError(null)
        const data = await authApi.sessions()
        const mapped: ActiveSession[] = data.sessions.map((session) => ({
          ...session,
          createdAt: new Date(session.createdAt),
          lastHeartbeatAt: new Date(session.lastHeartbeatAt),
        }))
        if (mounted) {
          setSessions(mapped)
        }
      } catch {
        if (mounted) {
          setSessionsError("Could not load active sessions. Your session may have expired — refresh the page to sign in again.")
        }
      } finally {
        if (mounted) {
          setIsSessionsLoading(false)
        }
      }
    }

    void loadSessions()

    return () => {
      mounted = false
    }
  }, [user])

  const avatarSrc = selectedAvatarPreview ?? currentAvatarSrc

  const handleSave = async () => {
    if (!user) {
      toast.error("You must be signed in")
      return
    }

    const body: { name?: string; username?: string; password?: string } = {}

    const trimmedName = name.trim()
    const trimmedUsername = username.trim()

    if (!trimmedName) {
      toast.error("Name is required")
      return
    }
    if (!trimmedUsername) {
      toast.error("Username is required")
      return
    }

    if (trimmedName !== user.name) body.name = trimmedName
    if (trimmedUsername !== user.username) body.username = trimmedUsername
    if (password.trim()) body.password = password.trim()

    try {
      setIsSaving(true)

      if (Object.keys(body).length > 0) {
        await usersApi.updateSelf(body)
      }

      if (avatarFile) {
        await usersApi.uploadMyAvatar(avatarFile)
      }

      if (Object.keys(body).length === 0 && !avatarFile) {
        toast.info("No changes to save")
        return
      }

      await refreshUser()
      setPassword("")
      setAvatarFile(null)
      toast.success("Profile updated")
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update profile"
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  const handleLogoutOthers = async () => {
    try {
      setIsLoggingOutOthers(true)
      const result = await authApi.logoutOthers()
      toast.success(
        result.removed > 0
          ? `Logged out ${result.removed} other session${result.removed > 1 ? "s" : ""}`
          : "No other active sessions found"
      )

      try {
        const data = await authApi.sessions()
        setSessions(
          data.sessions.map((session) => ({
            ...session,
            createdAt: new Date(session.createdAt),
            lastHeartbeatAt: new Date(session.lastHeartbeatAt),
          }))
        )
      } catch {
        setSessionsError("Could not refresh sessions list.")
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to log out other sessions"
      toast.error(message)
    } finally {
      setIsLoggingOutOthers(false)
    }
  }

  const resetCropDialog = () => {
    if (avatarCropSource) {
      URL.revokeObjectURL(avatarCropSource)
    }
    setAvatarCropSource(null)
    setAvatarCropName("avatar")
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    setIsCropDialogOpen(false)
    if (avatarInputRef.current) {
      avatarInputRef.current.value = ""
    }
  }

  const handleAvatarSelected = (file: File | null) => {
    if (!file) return

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      toast.error("Avatar must be JPG, PNG, or WEBP")
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Avatar must be 5MB or smaller")
      return
    }

    const sourceUrl = URL.createObjectURL(file)
    setAvatarCropSource(sourceUrl)
    setAvatarCropName(file.name)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    setIsCropDialogOpen(true)
  }

  const handleApplyCrop = async () => {
    if (!avatarCropSource || !croppedAreaPixels) {
      toast.error("Please adjust crop area first")
      return
    }

    try {
      setIsApplyingCrop(true)
      const croppedFile = await createCroppedAvatarFile(
        avatarCropSource,
        croppedAreaPixels,
        avatarCropName
      )
      setAvatarFile(croppedFile)
      toast.success("Avatar cropped and ready to save")
      resetCropDialog()
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to crop avatar"
      toast.error(message)
    } finally {
      setIsApplyingCrop(false)
    }
  }

  const otherSessionsCount = sessions.filter((session) => !session.isCurrent).length

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden rounded-3xl border-border/70 shadow-sm">
        <div className="bg-linear-to-r from-muted via-accent/50 to-accent/30 p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <div className="relative">
                <Avatar className="h-24 w-24 ring-4 ring-white shadow-lg">
                  {avatarSrc ? <AvatarImage src={avatarSrc} alt="Profile avatar" /> : null}
                  <AvatarFallback className="text-xl font-semibold">
                    {getInitials(user?.name ?? "User")}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white shadow-md transition hover:bg-blue-700"
                  aria-label="Change profile photo"
                  title="Change profile photo"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold tracking-tight text-foreground">
                  {user?.name ?? "User"}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">@{user?.username ?? "username"}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border bg-background/90 px-2.5 py-1 text-[11px] font-semibold text-foreground/85">
                    {user?.role ?? "N/A"}
                  </span>
                  <span className="rounded-full border border-border bg-background/90 px-2.5 py-1 text-[11px] font-semibold text-foreground/85">
                    {user?.office ?? "No office"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0">
              <Button
                className="w-full bg-primary hover:bg-primary/90 sm:w-auto"
                onClick={() => void handleSave()}
                disabled={isSaving}
              >
                <Save className="mr-2 h-4 w-4" />
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
          <Input
            id="avatar"
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null
              handleAvatarSelected(file)
            }}
          />
          <p className="mt-3 text-xs text-muted-foreground">Avatar: JPG, PNG, or WEBP up to 5MB.</p>
          {avatarFile ? (
            <p className="mt-1 text-xs font-medium text-primary">Selected: {avatarFile.name}</p>
          ) : null}
        </div>

        <CardContent className="space-y-8 p-6 sm:p-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Personal Info</h3>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                  <Input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="h-11 rounded-xl pl-9"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Security</h3>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Leave blank to keep current password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Account Controls</h3>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Role</Label>
                <Input value={user?.role ?? "-"} disabled className="h-11 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Label>Office</Label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                  <Input value={user?.office ?? "-"} disabled className="h-11 rounded-xl pl-9" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Office is managed by administrators.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Session Management</h3>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleLogoutOthers()}
                disabled={isSessionsLoading || isLoggingOutOthers || otherSessionsCount === 0}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {isLoggingOutOthers ? "Logging out..." : "Log Out Other Sessions"}
              </Button>
            </div>

            <div className="space-y-2 rounded-2xl border border-border/70 bg-muted/20 p-4">
              {isSessionsLoading ? (
                <p className="text-sm text-muted-foreground">Loading active sessions...</p>
              ) : sessionsError ? (
                <p className="text-sm text-amber-600">{sessionsError}</p>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active sessions found.</p>
              ) : (
                sessions.map((session) => {
                  const isMobile =
                    (session.userAgent || "").toLowerCase().includes("mobile")
                    || (session.userAgent || "").toLowerCase().includes("android")
                    || (session.userAgent || "").toLowerCase().includes("iphone")

                  return (
                    <div
                      key={session.id}
                      className="rounded-xl border border-border/60 bg-background/80 p-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                            {isMobile ? (
                              <Smartphone className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Laptop className="h-4 w-4 text-muted-foreground" />
                            )}
                            {getSessionDeviceLabel(session.userAgent)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {session.userAgent || "User agent unavailable"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Last active: {formatSessionDate(session.lastHeartbeatAt)}
                          </p>
                        </div>
                        <span
                          className={
                            session.isCurrent
                              ? "rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                              : "rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-semibold text-foreground/85"
                          }
                        >
                          {session.isCurrent ? "Current" : "Other"}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              You can end all sessions except this device if you suspect unauthorized access.
            </p>
          </section>
        </CardContent>
      </Card>

      <Dialog open={isCropDialogOpen} onOpenChange={(open) => {
        if (!open) {
          resetCropDialog()
        }
      }}>
        <DialogContent className="max-w-2xl overflow-hidden p-0" showCloseButton={false}>
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>Crop Profile Picture</DialogTitle>
            <DialogDescription>
              Drag and zoom your photo to fit a square profile picture.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6">
            <div className="relative h-[360px] w-full overflow-hidden rounded-xl bg-muted-foreground/90">
              {avatarCropSource ? (
                <Cropper
                  image={avatarCropSource}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="rect"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, croppedPixels) => setCroppedAreaPixels(croppedPixels)}
                />
              ) : null}
            </div>
            <div className="mt-4 space-y-2">
              <Label htmlFor="avatar-zoom">Zoom</Label>
              <input
                id="avatar-zoom"
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 rounded-none px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={resetCropDialog}
              disabled={isApplyingCrop}
            >
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleApplyCrop()} disabled={isApplyingCrop}>
              {isApplyingCrop ? "Applying..." : "Apply Crop"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
