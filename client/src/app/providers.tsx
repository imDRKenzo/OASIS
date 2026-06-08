"use client"

import { ReactNode, useEffect, useState } from "react"
import { ThemeProvider } from "next-themes"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AuthProvider, useAuth } from "@/hooks/use-auth"
import { authApi } from "@/lib/api-client"
import { SidebarProvider } from "@/hooks/use-sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { TopLoader } from "@/components/top-loader"
import { NavigationProgress } from "@/components/navigation-progress"
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay"

function SessionHeartbeat() {
  const { user, isSessionValidated } = useAuth()
  useEffect(() => {
    if (!user || !user.sessionId || !isSessionValidated) return
    const id = window.setInterval(() => {
      authApi.heartbeat().catch(() => {})
    }, 45_000)
    return () => window.clearInterval(id)
  }, [user, isSessionValidated])
  return null
}

function AuthTransitionOverlay() {
  const { isLoggingOut, isSigningIn } = useAuth()
  const isVisible = isLoggingOut || isSigningIn
  const message = isLoggingOut
    ? "Signing out..."
    : isSigningIn
      ? "Signing in..."
      : ""

  return (
    <AuthLoadingOverlay
      isVisible={isVisible}
      message={message}
      minDisplayDuration={1500}
      className="z-10000"
    />
  )
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      })
  )

  return (
    <ThemeProvider attribute="class" forcedTheme="light" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SessionHeartbeat />
          <SidebarProvider>
            <TooltipProvider delay={280}>
              <TopLoader />
              <NavigationProgress />
              <AuthTransitionOverlay />
              {children}
              <Toaster position="top-right" richColors closeButton />
            </TooltipProvider>
          </SidebarProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
