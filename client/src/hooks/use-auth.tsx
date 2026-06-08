"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import type { SessionUser } from "@/types"
import { authApi } from "@/lib/api-client"
import { parsePublicUser } from "@/lib/api-mappers"

const STORAGE_KEY = "dict-user"

type AuthContextType = {
  user: SessionUser | null
  login: (
    username: string,
    password: string
  ) => Promise<{ ok: boolean; message?: string }>
  logout: () => void
  performLogout: () => void
  refreshUser: () => Promise<void>
  isLoading: boolean
  isSessionValidated: boolean
  isLoggingOut: boolean
  isSigningIn: boolean
  setIsSigningIn: (value: boolean) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function readStoredUser(): SessionUser | null {
  if (typeof window === "undefined") return null
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as SessionUser
    if (parsed?.id) return parsed
    return null
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSessionValidated, setIsSessionValidated] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isSigningIn, setIsSigningIn] = useState(false)

  const clearSession = useCallback(() => {
    setUser(null)
    setIsSessionValidated(false)
    // Best-effort server logout so the DB session is cleaned up,
    // which prevents the "already active on another device" deadlock on re-login.
    authApi.logout().catch(() => {})
    router.push("/login")
  }, [router])

  useEffect(() => {
    const onExpired = () => clearSession()
    window.addEventListener("dictSessionExpired", onExpired)
    return () => window.removeEventListener("dictSessionExpired", onExpired)
  }, [clearSession])

  useEffect(() => {
    let mounted = true

    const restoreSession = async () => {
      const stored = readStoredUser()
      if (stored && mounted) {
        setUser(stored)
        setIsSessionValidated(false)
      }

      try {
        const data = await authApi.me()
        const base = parsePublicUser(data.user)
        const sessionUser: SessionUser = {
          ...base,
          ...(stored?.sessionId ? { sessionId: stored.sessionId } : {}),
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser))
        if (mounted) {
          setUser(sessionUser)
          setIsSessionValidated(true)
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY)
        if (mounted) {
          setUser(null)
          setIsSessionValidated(false)
        }
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    void restoreSession()

    const onStorage = () => setUser(readStoredUser())
    window.addEventListener("dictUserUpdated", onStorage)
    return () => {
      mounted = false
      window.removeEventListener("dictUserUpdated", onStorage)
    }
  }, [])

  const login = async (
    username: string,
    password: string
  ): Promise<{ ok: boolean; message?: string }> => {
    try {
      const data = await authApi.login(username, password)
      const base = parsePublicUser(data.user)
      const sessionUser: SessionUser = {
        ...base,
        sessionId: data.sessionId,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser))
      setUser(sessionUser)
      setIsSessionValidated(true)
      return { ok: true }
    } catch (error: unknown) {
      const e = error as {
        response?: { data?: { message?: string | string[] } }
        message?: string
      }
      const rawMessage = e?.response?.data?.message
      const message = Array.isArray(rawMessage)
        ? rawMessage[0]
        : rawMessage || e?.message || "Invalid username or password"
      return { ok: false, message }
    }
  }

  const logout = () => {
    setUser(null)
    setIsSessionValidated(false)
    localStorage.removeItem(STORAGE_KEY)
  }

  const performLogout = () => {
    setIsLoggingOut(true)
    setTimeout(async () => {
      await authApi.logout()
      setUser(null)
      setIsSessionValidated(false)
      setTimeout(() => setIsLoggingOut(false), 500)
    }, 1500)
  }

  const refreshUser = async () => {
    const data = await authApi.me()
    const base = parsePublicUser(data.user)
    const raw = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null
    let currentSessionId: string | undefined
    if (raw) {
      try {
        currentSessionId = (JSON.parse(raw) as { sessionId?: string }).sessionId
      } catch {
        currentSessionId = undefined
      }
    }
    const sessionUser: SessionUser = {
      ...base,
      ...(currentSessionId ? { sessionId: currentSessionId } : {}),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser))
    setUser(sessionUser)
    setIsSessionValidated(true)
    window.dispatchEvent(new Event("dictUserUpdated"))
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        performLogout,
        refreshUser,
        isLoading,
        isSessionValidated,
        isLoggingOut,
        isSigningIn,
        setIsSigningIn,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
