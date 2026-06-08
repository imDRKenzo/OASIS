"use client"

import { usePathname } from "next/navigation"
import { useRouter } from "next/navigation"
import { LogOut, User as UserIcon, Menu } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/hooks/use-auth"
import { useSidebar } from "@/hooks/use-sidebar"
import { apiBaseUrl } from "@/lib/api-client"
import { NotificationsPopover } from "@/components/notifications-popover"
import { cn } from "@/lib/utils"

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/inventory": "Inventory",
  "/deployment-history": "Deployment history",
  "/audit-log": "Audit Log",
  "/accountable-persons": "Accountable Persons",
  "/reports": "Reports",
  "/user-management": "User Management",
  "/help": "Help / Guide",
  "/about": "About",
  "/profile": "Profile",
}

const pageSubtitles: Record<string, string> = {
  "/dashboard": "Overview of inventory and deployments",
  "/inventory": "Equipment, ICT assets, and furniture",
  "/deployment-history": "Borrow, transfer, donate, and returns",
  "/audit-log": "Admin-only trace of important record changes",
  "/accountable-persons": "Personnel accountable for assets",
  "/reports": "Summaries and exports",
  "/user-management": "Roles and access",
  "/help": "How-to guide and support contacts",
  "/about": "Product, organization, and technical overview",
  "/profile": "Manage your account details",
}

function getPageTitle(pathname: string): string {
  if (pathname === "/inventory/supplies" || pathname.startsWith("/inventory/supplies/")) {
    return "Supplies"
  }
  if (pathname.startsWith("/deployment-history/") && pathname !== "/deployment-history") {
    return "Deployment detail"
  }
  for (const [path, title] of Object.entries(pageTitles)) {
    if (pathname === path || pathname.startsWith(path + "/")) {
      return title
    }
  }
  return "Dashboard"
}

function getPageSubtitle(pathname: string): string | undefined {
  if (pathname === "/inventory/supplies" || pathname.startsWith("/inventory/supplies/")) {
    return "Consumables and office supplies stock"
  }
  if (pathname.startsWith("/deployment-history/") && pathname !== "/deployment-history") {
    return "Full record, documentation photos, and return"
  }
  for (const [path, sub] of Object.entries(pageSubtitles)) {
    if (pathname === path || pathname.startsWith(path + "/")) {
      return sub
    }
  }
  return undefined
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

/** Profile dropdown second line: role only (no username or office). */
function profileRoleLine(role: string | undefined): string {
  return role?.trim() ?? ""
}

export function Header() {
  const router = useRouter()
  const pathname = usePathname()
  const { user, performLogout } = useAuth()
  const { setMobileOpen, isMobile } = useSidebar()
  const title = getPageTitle(pathname)
  const subtitle = getPageSubtitle(pathname)

  const avatarSrc = user?.avatarPath
    ? `${apiBaseUrl}${user.avatarPath.startsWith("/") ? "" : "/"}${user.avatarPath}`
    : undefined

  return (
    <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80">
      <div className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="hidden text-xs text-muted-foreground sm:block sm:text-sm">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-5 sm:gap-6">
          <NotificationsPopover />

          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                "flex items-center gap-2 rounded-full py-1 pl-0.5 pr-1 outline-none transition-colors sm:gap-2.5 sm:pr-2",
                "border-0 bg-transparent hover:bg-black/[0.06] dark:hover:bg-white/[0.08]",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              )}
            >
              <Avatar size="lg" className="size-10 sm:size-11">
                {avatarSrc ? <AvatarImage src={avatarSrc} alt={user?.name ?? "User avatar"} /> : null}
                <AvatarFallback className="bg-linear-to-br from-primary to-primary/80 text-sm font-semibold text-primary-foreground sm:text-[0.9375rem]">
                  {user ? getInitials(user.name) : "U"}
                </AvatarFallback>
              </Avatar>
              <div className="hidden max-w-[10rem] text-left md:block lg:max-w-[14rem]">
                <p className="truncate text-sm font-semibold leading-tight text-foreground sm:text-[0.9375rem]">
                  {user?.name ?? "User"}
                </p>
                <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {user ? profileRoleLine(user.role) || "—" : "N/A"}
                </p>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 rounded-xl border border-border/80 bg-background p-1 shadow-none sm:w-60"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2 py-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-foreground">{user?.name}</span>
                    <span className="text-xs font-normal leading-snug text-muted-foreground">
                      {user ? profileRoleLine(user.role) : ""}
                    </span>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => router.push("/profile")}>
                  <UserIcon className="mr-2 h-4 w-4" />
                  Profile
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={performLogout}
                  className="text-red-600 focus:text-red-600"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
