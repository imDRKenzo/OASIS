import axios from "axios"
import type { CreateDeploymentBody } from "@/lib/deployment-api-types"

const isBrowser = typeof window !== "undefined"
const inferredBase = isBrowser
  ? `${window.location.protocol}//${window.location.hostname}:3001`
  : "http://localhost:3001"
export const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || inferredBase

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
})

const STORAGE_KEY = "dict-user"

apiClient.interceptors.request.use(
  (config) => {
    const url = config.url || ""
    const isLogin =
      url === "/auth/login" || url.endsWith("/auth/login")
    if (isLogin) return config

    if (isBrowser) {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        try {
          const stored = JSON.parse(raw) as { id?: string; sessionId?: string }
          if (stored?.id) config.headers["user-id"] = stored.id
          if (stored?.sessionId) {
            config.headers["session-id"] = stored.sessionId
          }
        } catch {
          /* ignore */
        }
      }
    }
    return config
  },
  (err) => Promise.reject(err)
)

export const handleSessionExpired = () => {
  if (!isBrowser) return
  localStorage.removeItem(STORAGE_KEY)
  window.dispatchEvent(new Event("dictUserUpdated"))
  window.location.href = "/login"
}

apiClient.interceptors.response.use(
  (r) => r,
  (error) => {
    const status = error?.response?.status
    const requestUrl = String(error?.config?.url || "")
    const isLogin = requestUrl.endsWith("/auth/login")
    const isSessionProbe = requestUrl.endsWith("/auth/me")
    if (status === 401 && !isLogin && !isSessionProbe) {
      handleSessionExpired()
      return Promise.reject(new Error("Session expired. Please log in again."))
    }
    if (error.message === "Network Error" || error.code === "ECONNABORTED") {
      const hint = `Cannot reach API at ${apiBaseUrl}. Ensure the server is running and CORS allows ${isBrowser ? window.location.origin : "this origin"}.`
      return Promise.reject(new Error(hint))
    }
    return Promise.reject(error)
  }
)

export const authApi = {
  login: async (username: string, password: string) => {
    const { data } = await apiClient.post<{
      user: Record<string, unknown>
      sessionId: string
    }>("/auth/login", { username, password })
    return data
  },
  heartbeat: async () => {
    const { data } = await apiClient.post("/auth/heartbeat")
    return data
  },
  me: async () => {
    const { data } = await apiClient.get<{ user: Record<string, unknown> }>("/auth/me")
    return data
  },
  sessions: async () => {
    const { data } = await apiClient.get<{
      sessions: Array<{
        id: string
        userAgent: string | null
        createdAt: string
        lastHeartbeatAt: string
        isCurrent: boolean
      }>
    }>("/auth/sessions")
    return data
  },
  logoutOthers: async () => {
    const { data } = await apiClient.post<{ removed: number }>("/auth/logout-others")
    return data
  },
  logout: async () => {
    try {
      await apiClient.post("/auth/logout")
    } catch {
      /* ignore */
    }
    if (isBrowser) {
      localStorage.removeItem(STORAGE_KEY)
      window.dispatchEvent(new Event("dictUserUpdated"))
    }
  },
}

export const classificationsApi = {
  list: async () => {
    const { data } = await apiClient.get<unknown[]>("/classifications")
    return data
  },
}

export const categoriesApi = classificationsApi

export type NotificationDto = {
  id: string
  type: string
  title: string
  body: string | null
  linkHref: string
  payload: unknown
  createdAt: string
  updatedAt: string
  read: boolean
}

export const notificationsApi = {
  list: async () => {
    const { data } = await apiClient.get<{
      notifications: NotificationDto[]
      unreadCount: number
    }>("/notifications")
    return data
  },
  markRead: async (id: string) => {
    const { data } = await apiClient.patch<{ ok: boolean }>(
      `/notifications/${id}/read`
    )
    return data
  },
  markAllRead: async () => {
    const { data } = await apiClient.post<{ ok: boolean }>(
      "/notifications/read-all"
    )
    return data
  },
}

export const itemsApi = {
  list: async (params?: {
    search?: string
    classificationId?: string
    status?: string
    needsAttention?: string
    excludeSupplies?: string
    suppliesOnly?: string
    discardedOnly?: string
    page?: number
    limit?: number
    sortBy?: string
    sortOrder?: "asc" | "desc"
  }) => {
    const { data } = await apiClient.get<{
      data: unknown[]
      total: number
      page: number
      limit: number
      totalPages: number
    }>("/items", { params })
    return data
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<unknown>(`/items/${id}`)
    return data
  },
  create: async (body: Record<string, unknown>) => {
    const { data } = await apiClient.post<unknown>("/items", body)
    return data
  },
  update: async (id: string, body: Record<string, unknown>) => {
    const { data } = await apiClient.patch<unknown>(`/items/${id}`, body)
    return data
  },
  transferAccountability: async (
    id: string,
    body: { accountablePersonId: string; note?: string | null }
  ) => {
    const { data } = await apiClient.post<unknown>(
      `/items/${id}/transfer-accountability`,
      body
    )
    return data
  },
  remove: async (id: string) => {
    await apiClient.delete(`/items/${id}`)
  },
  /** Admin-only: clears discard and returns the item to active inventory. */
  restore: async (id: string) => {
    const { data } = await apiClient.post<{ ok: boolean }>(`/items/${id}/restore`)
    return data
  },
  dashboard: async () => {
    const { data } = await apiClient.get<unknown>("/items/dashboard")
    return data
  },
}

export const accountablePersonsApi = {
  list: async () => {
    const { data } = await apiClient.get<unknown[]>("/accountable-persons")
    return data
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<unknown>(`/accountable-persons/${id}`)
    return data
  },
  create: async (body: Record<string, unknown>) => {
    const { data } = await apiClient.post<unknown>("/accountable-persons", body)
    return data
  },
  update: async (id: string, body: Record<string, unknown>) => {
    const { data } = await apiClient.patch<unknown>(
      `/accountable-persons/${id}`,
      body
    )
    return data
  },
  remove: async (id: string) => {
    await apiClient.delete(`/accountable-persons/${id}`)
  },
}

export const deploymentsApi = {
  list: async (params?: Record<string, string | undefined>) => {
    const { data } = await apiClient.get<unknown[]>("/deployments", {
      params,
    })
    return data
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<unknown>(`/deployments/${id}`)
    return data
  },
  create: async (body: CreateDeploymentBody) => {
    const { data } = await apiClient.post<unknown>("/deployments", body)
    return data
  },
  update: async (id: string, body: Record<string, unknown>) => {
    const { data } = await apiClient.patch<unknown>(`/deployments/${id}`, body)
    return data
  },
}

export const usersApi = {
  list: async () => {
    const { data } = await apiClient.get<unknown[]>("/users")
    return data
  },
  create: async (body: Record<string, unknown>) => {
    const { data } = await apiClient.post<unknown>("/users", body)
    return data
  },
  update: async (id: string, body: Record<string, unknown>) => {
    const { data } = await apiClient.patch<unknown>(`/users/${id}`, body)
    return data
  },
  updateSelf: async (body: {
    name?: string
    username?: string
    password?: string
  }) => {
    const { data } = await apiClient.patch<unknown>("/users/me", body)
    return data
  },
  uploadMyAvatar: async (file: File) => {
    const form = new FormData()
    form.append("file", file)
    const { data } = await apiClient.post<unknown>("/users/me/avatar", form, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    return data
  },
  remove: async (id: string) => {
    await apiClient.delete(`/users/${id}`)
  },
}

export type AuditLogRowDto = {
  id: string
  createdAt: string
  actorUserId: string | null
  actorName: string
  actorUsername: string
  action: string
  entityType: string
  entityId: string | null
  summary: string
}

export const auditLogsApi = {
  metaActions: async () => {
    const { data } = await apiClient.get<{
      actions: { value: string; label: string }[]
    }>("/audit-logs/meta/actions")
    return data
  },
  list: async (params?: {
    from?: string
    to?: string
    action?: string
    cursor?: string
    limit?: number
  }) => {
    const { data } = await apiClient.get<{
      data: AuditLogRowDto[]
      nextCursor: string | null
    }>("/audit-logs", { params })
    return data
  },
}

export const photosApi = {
  list: async (params: { itemId?: string; deploymentId?: string }) => {
    const { data } = await apiClient.get<unknown[]>("/photos", { params })
    return data
  },
  upload: async (payload: {
    itemId?: string
    deploymentId?: string
    caption?: string
    photoType?: "ITEM" | "DEPLOYMENT" | "RETURN" | "DOCUMENTATION"
    files: File[]
  }) => {
    const form = new FormData()
    if (payload.itemId) form.append("itemId", payload.itemId)
    if (payload.deploymentId) form.append("deploymentId", payload.deploymentId)
    if (payload.caption?.trim()) form.append("caption", payload.caption.trim())
    if (payload.photoType) form.append("photoType", payload.photoType)
    payload.files.forEach((file) => form.append("files", file))

    const { data } = await apiClient.post<unknown[]>("/photos/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    return data
  },
  remove: async (id: string) => {
    await apiClient.delete(`/photos/${id}`)
  },
}

