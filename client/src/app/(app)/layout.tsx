"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import { useAuth } from "@/hooks/use-auth"
import { useSidebar } from "@/hooks/use-sidebar"
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay"
import { cn } from "@/lib/utils"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isSigningIn, setIsSigningIn } = useAuth()
  const { collapsed, isMobile } = useSidebar()
  const router = useRouter()
  const [initialLoading, setInitialLoading] = useState(true)

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push("/login")
        return
      }

      if (isSigningIn) {
        // Brief pause after login so the success state is visible
        const timer = setTimeout(() => {
          setIsSigningIn(false)
          setInitialLoading(false)
        }, 400)
        return () => clearTimeout(timer)
      }

      // Already authenticated — show content immediately (defer to avoid sync setState in effect)
      const t = setTimeout(() => setInitialLoading(false), 0)
      return () => clearTimeout(t)
    }
  }, [user, isLoading, router, isSigningIn, setIsSigningIn])

  if (isLoading || initialLoading) {
    if (isSigningIn) {
      return null
    }
    return <AuthLoadingOverlay isVisible message="" minDisplayDuration={1500} />
  }

  if (!user) return null

  return (
    <div className="app-shell-clean min-h-screen bg-background text-foreground">
      <Sidebar />
      <div
        className={cn(
          "flex min-h-screen flex-col bg-background transition-all duration-300",
          isMobile ? "pl-0" : collapsed ? "lg:pl-[72px]" : "lg:pl-[260px]"
        )}
      >
        <Header />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
