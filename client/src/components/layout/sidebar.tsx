"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  ArrowLeftRight,
  Users,
  FileText,
  Shield,
  FileClock,
  HelpCircle,
  Info,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/hooks/use-auth"
import { useSidebar } from "@/hooks/use-sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type NavItem = {
  label: string
  href: string
  icon: LucideIcon
  adminOnly?: boolean
}

const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "Main",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Inventory", href: "/inventory", icon: Package },
      { label: "Supplies", href: "/inventory/supplies", icon: ClipboardList },
      { label: "Deployment history", href: "/deployment-history", icon: ArrowLeftRight },
      { label: "Accountable Persons", href: "/accountable-persons", icon: Users },
      { label: "Reports", href: "/reports", icon: FileText },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "User Management", href: "/user-management", icon: Shield, adminOnly: true },
      { label: "Audit Log", href: "/audit-log", icon: FileClock, adminOnly: true },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "Help / Guide", href: "/help", icon: HelpCircle },
      { label: "About", href: "/about", icon: Info },
    ],
  },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { user } = useAuth()
  const { collapsed, isMobile } = useSidebar()

  const showLabels = isMobile || !collapsed

  return (
    <>
      <nav className="min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto overscroll-y-contain px-3 py-4 scrollbar-thin [-webkit-overflow-scrolling:touch]">
        {navSections.map((section) => {
          const filteredItems = section.items.filter(
            (item) => !item.adminOnly || user?.role === "ADMIN"
          )
          if (!filteredItems.length) return null

          return (
            <div key={section.title} className="space-y-1">
              <p
                className={cn(
                  "px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500",
                  !showLabels && "sr-only"
                )}
              >
                {section.title}
              </p>

              {filteredItems.map((item) => {
                const isActive =
                  item.href === "/inventory"
                    ? pathname === "/inventory"
                    : pathname === item.href || pathname.startsWith(item.href + "/")
                const Icon = item.icon

                const linkEl = (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isActive
                          ? "bg-blue-100 text-blue-700"
                          : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </div>
                    {showLabels && <span className="truncate">{item.label}</span>}
                  </Link>
                )

                if (!showLabels) {
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger className="w-full">{linkEl}</TooltipTrigger>
                      <TooltipContent side="right" className="font-medium">
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  )
                }

                return <div key={item.href}>{linkEl}</div>
              })}
            </div>
          )
        })}
      </nav>
    </>
  )
}

export function Sidebar() {
  const { collapsed, toggle, mobileOpen, setMobileOpen, isMobile } = useSidebar()

  if (isMobile) {
    return (
      <>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <aside
          className={cn(
            "fixed left-0 top-0 z-50 flex h-[100dvh] max-h-[100dvh] w-[280px] flex-col overflow-hidden bg-background text-slate-900 transition-transform duration-300 ease-in-out lg:hidden",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            <div className="flex items-center gap-3">
              <Image
                src="/images/Department_of_Information_and_Communications_Technology_(DICT)_-_Seal_only.svg"
                alt="DICT Logo"
                width={40}
                height={40}
                className="h-10 w-10 shrink-0"
              />
              <div className="flex flex-col">
                <span className="font-[family-name:var(--font-brand)] text-[20px] font-bold leading-none tracking-tight text-slate-900">
                  DICT OASIS
                </span>
              </div>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </aside>
      </>
    )
  }

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 hidden h-screen flex-col overflow-hidden bg-background text-slate-900 transition-all duration-300 lg:flex",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      <button
        onClick={toggle}
        className={cn(
          "flex h-16 items-center gap-3 rounded-xl transition-colors hover:bg-slate-50",
          collapsed ? "justify-center px-0" : "px-4"
        )}
      >
        <Image
          src="/images/Department_of_Information_and_Communications_Technology_(DICT)_-_Seal_only.svg"
          alt="DICT Logo"
          width={40}
          height={40}
          className="h-10 w-10 shrink-0"
        />
        {!collapsed && (
          <div className="flex flex-col overflow-hidden text-left">
            <span className="truncate font-[family-name:var(--font-brand)] text-[20px] font-bold leading-none tracking-tight text-slate-900">
              DICT OASIS
            </span>
          </div>
        )}
      </button>

      <SidebarContent />
    </aside>
  )
}
