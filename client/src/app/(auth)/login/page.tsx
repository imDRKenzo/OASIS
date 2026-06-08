"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { LogIn, Eye, EyeOff } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/hooks/use-auth"
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay"
import { toast } from "sonner"

export default function LoginPage() {
  const router = useRouter()
  const {
    login,
    user,
    isLoading,
    isSessionValidated,
    isLoggingOut,
    isSigningIn,
    setIsSigningIn,
  } = useAuth()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)

  useEffect(() => {
    if (!isLoading) {
      if (user && isSessionValidated) {
        const t0 = setTimeout(() => setIsCheckingAuth(true), 0)
        const timer = setTimeout(() => {
          router.replace("/dashboard")
        }, 1500)
        return () => {
          clearTimeout(t0)
          clearTimeout(timer)
        }
      } else if (isLoggingOut) {
        const t0 = setTimeout(() => setIsCheckingAuth(false), 0)
        return () => clearTimeout(t0)
      } else {
        const timer = setTimeout(() => {
          setIsCheckingAuth(false)
        }, 1000)
        return () => clearTimeout(timer)
      }
    }
  }, [user, isLoading, isSessionValidated, router, isLoggingOut])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSigningIn(true)

    await new Promise((resolve) => setTimeout(resolve, 300))

    const result = await login(username, password)
    if (result.ok) {
      setTimeout(() => {
        router.push("/dashboard")
      }, 1500)
    } else {
      setIsSigningIn(false)
      toast.error(result.message || "Invalid username or password")
    }
  }

  const showPageOverlay = isCheckingAuth && !isSigningIn && !isLoggingOut

  return (
    <div className="flex min-h-screen">
      <AuthLoadingOverlay
        isVisible={showPageOverlay}
        message=""
        minDisplayDuration={1500}
      />
      <div className="relative hidden lg:flex lg:w-[55%] xl:w-[60%]">
        <Image
          src="/images/DICT_loginPage.png"
          alt="DICT Building"
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-900/20 to-slate-900/5" />
        <div className="absolute inset-0 bg-primary/20" />

        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14">
          <div className="flex items-center gap-3">
            <Image
              src="/images/Department_of_Information_and_Communications_Technology_(DICT)_-_Seal_only.svg"
              alt="DICT Logo"
              width={44}
              height={44}
              className="h-11 w-11 drop-shadow-lg"
            />
            <div>
              <p className="text-sm font-bold tracking-wide text-white">
                DICT NVPO
              </p>
              <p className="text-[11px] text-white/60">Office Asset Services Inventory System</p>
            </div>
          </div>

          <div className="max-w-lg space-y-4">
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
              DICT OASIS
            </h1>
            <p className="text-sm leading-relaxed text-white/70 xl:text-base">
              Office Asset Services Inventory System for DICT Nueva Vizcaya Provincial Office.
            </p>
            <p className="pt-2 text-[13px] text-white/50">&copy; 2026 DICT NVPO</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col bg-background lg:w-[45%] xl:w-[40%]">
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-[400px] rounded-2xl border border-border/80 bg-card p-8">
            <div className="mb-8 text-center">
              <div className="mb-6 flex justify-center">
                <Image
                  src="/images/Department_of_Information_and_Communications_Technology_(DICT)_-_Seal_only.svg"
                  alt="DICT Logo"
                  width={64}
                  height={64}
                  className="h-16 w-16"
                />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Sign in to access DICT OASIS
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-[13px] font-medium text-foreground/90">
                  Username
                </Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="h-11 rounded-xl border-input bg-background px-4 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[13px] font-medium text-foreground/90">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  className="h-11 rounded-xl border-input bg-background px-4 pr-11 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <Button
                type="submit"
                disabled={isSigningIn}
                className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <LogIn className="mr-2 h-4 w-4" />
                Sign In
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Authorized users only. Contact your administrator if you need
              access.
            </p>
          </div>
        </div>

        <div className="px-6 pb-6 text-center lg:hidden">
          <p className="text-xs text-muted-foreground">
            &copy; 2026 DICT NVPO
          </p>
        </div>
      </div>
    </div>
  )
}
