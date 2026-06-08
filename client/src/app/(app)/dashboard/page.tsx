"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/status-badge"
import {
  Package,
  CheckCircle,
  ArrowUpRight,
  AlertTriangle,
  Clock,
  MapPin,
  ChevronRight,
  Activity,
  Users,
  Sparkles,
  Calendar,
} from "lucide-react"
import { formatPH as format, formatDistanceToNowPH as formatDistanceToNow } from "@/lib/date"
import { itemsApi } from "@/lib/api-client"
import { parseDeploymentWithItem, parseItemWithClassification } from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"
import { Skeleton } from "@/components/ui/skeleton"

function getActivityType(status: string) {
  switch (status) {
    case "BORROWED":
    case "DONATED":
      return { label: "Deployed", className: "bg-[#dce9ff] text-[#004a97] border-[#bfdbfe]" }
    case "RETURNED":
      return { label: "Returned", className: "bg-emerald-100 text-emerald-700 border-emerald-200" }
    case "TRANSFERRED":
      return { label: "Transferred", className: "bg-sky-100 text-sky-700 border-sky-200" }
    case "OVERDUE":
      return { label: "Overdue", className: "bg-red-100 text-red-700 border-red-200" }
    default:
      return { label: "Deployed", className: "bg-[#dce9ff] text-[#004a97] border-[#bfdbfe]" }
  }
}

export default function DashboardPage() {
  const { user } = useAuth()

  const { data: dash, isLoading: dashLoading } = useQuery({
    queryKey: ["items", "dashboard"],
    queryFn: () => itemsApi.dashboard(),
    enabled: !!user,
  })

  const { data: recentItemsRes } = useQuery({
    queryKey: ["items", "recent-added"],
    queryFn: () => itemsApi.list({ page: 1, limit: 4, sortBy: "createdAt", sortOrder: "desc" }),
    enabled: !!user,
  })
  const recentItems = (recentItemsRes?.data ?? []).map(parseItemWithClassification)

  const summary = dash as
    | {
        summary: {
          totalItems: number
          serviceable: number
          deployed: number
          unserviceableOnHold: number
          activeBorrowedCount: number
        }
        classificationCounts: { name: string; count: number }[]
        borrowedPreview: unknown[]
        recentDeployments: unknown[]
      }
    | undefined

  const borrowedPreview = (summary?.borrowedPreview ?? []).map(
    parseDeploymentWithItem
  )
  const recentDeployments = (summary?.recentDeployments ?? []).map(
    parseDeploymentWithItem
  )

  const activeBorrowedCount = summary?.summary.activeBorrowedCount ?? 0

  const summaryCards = summary
    ? [
        {
          title: "Total Items",
          value: summary.summary.totalItems,
          sub: "units in inventory",
          icon: Package,
          iconWrap: "bg-[#eaf2ff]",
          iconColor: "text-[#005cb9]",
          border: "border-[#d8e7ff]",
          href: "/inventory",
        },
        {
          title: "Serviceable",
          value: summary.summary.serviceable,
          sub: "ready for deployment",
          icon: CheckCircle,
          iconWrap: "bg-emerald-50",
          iconColor: "text-emerald-600",
          border: "border-emerald-200",
          href: "/inventory?status=SERVICEABLE",
        },
        {
          title: "Deployed",
          value: summary.summary.deployed,
          sub: `${activeBorrowedCount} open deployment${activeBorrowedCount !== 1 ? "s" : ""} (borrow or transfer)`,
          icon: ArrowUpRight,
          iconWrap: "bg-indigo-50",
          iconColor: "text-indigo-600",
          border: "border-indigo-200",
          href: "/inventory?status=DEPLOYED",
        },
        {
          title: "Unserviceable / On Hold",
          value: summary.summary.unserviceableOnHold,
          sub: "needs attention",
          icon: AlertTriangle,
          iconWrap: "bg-rose-50",
          iconColor: "text-rose-600",
          border: "border-rose-200",
          href: "/inventory?status=NEEDS_ATTENTION",
        },
      ]
    : []

  const classificationData = summary?.classificationCounts ?? []
  const totalClassificationCount = classificationData.reduce((s, c) => s + c.count, 0)

  if (dashLoading || !summary) {
    return (
      <div className="space-y-6 sm:space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-72" />
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Skeleton className="h-64 rounded-2xl lg:col-span-3" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
  }

  const firstName = user?.name ? user.name.split(" ")[0] : ""
  const today = new Date()

  return (
    <div className="space-y-5 sm:space-y-6">

      {/* Welcome + Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="text-[15px] leading-6 text-muted-foreground">
            Welcome back{firstName ? `, ${firstName}` : ""}. Here&apos;s a snapshot for{" "}
            <span className="font-medium text-foreground">
              {format(today, "EEEE, MMMM d")}
            </span>
            .
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {summaryCards.map((card) => (
          <Link key={card.title} href={card.href} className="group">
            <Card
              className={`rounded-2xl border ${card.border} bg-white shadow-sm ring-1 ring-black/[0.02] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md`}
            >
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}
                    >
                      <card.icon className={`h-4.5 w-4.5 ${card.iconColor}`} />
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      {card.value}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      {card.title}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {card.sub}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Chart + Borrowed */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-5">

        {/* Left column: Items by Classification + Recently Added */}
        <div className="lg:col-span-3 flex flex-col gap-4 sm:gap-5">

        {/* Items by Classification */}
        <Card className="rounded-2xl border-0 shadow-sm ring-1 ring-black/[0.025] dark:ring-white/[0.06]">
          <CardHeader className="pb-1 px-4 sm:px-6 pt-5">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
                  Items by Classification
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {totalClassificationCount} total unit{totalClassificationCount !== 1 ? "s" : ""} across {classificationData.length} classifications
                </p>
              </div>
              <Link
                href="/inventory"
                className="text-xs font-medium text-[#005cb9] hover:text-[#004a97] transition-colors flex items-center gap-0.5"
              >
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-6 pt-3 sm:px-6">
            {classificationData.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                No classification data yet
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {classificationData
                  .slice()
                  .sort((a, b) => b.count - a.count)
                  .map((cat, i) => {
                    const pct = totalClassificationCount > 0
                      ? Math.round((cat.count / totalClassificationCount) * 100)
                      : 0
                    const colors = [
                      { dot: "#005cb9", text: "text-[#005cb9]", bar: "linear-gradient(90deg,#0072ce 0%,#005cb9 100%)" },
                      { dot: "#2563eb", text: "text-[#005cb9]", bar: "linear-gradient(90deg,#3b82f6 0%,#2563eb 100%)" },
                      { dot: "#0f766e", text: "text-teal-700", bar: "linear-gradient(90deg,#14b8a6 0%,#0f766e 100%)" },
                      { dot: "#0ea5e9", text: "text-sky-600", bar: "linear-gradient(90deg,#38bdf8 0%,#0284c7 100%)" },
                      { dot: "#64748b", text: "text-slate-600", bar: "linear-gradient(90deg,#94a3b8 0%,#64748b 100%)" },
                      { dot: "#f59e0b", text: "text-amber-600", bar: "linear-gradient(90deg,#fbbf24 0%,#f59e0b 100%)" },
                    ]
                    const c = colors[i % colors.length]
                    return (
                      <div key={cat.name} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.dot }} />
                            <span className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-300">
                              {cat.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                              {cat.count}
                            </span>
                            <span className={`text-[11px] font-semibold tabular-nums ${c.text} min-w-[32px] text-right`}>
                              {pct}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${pct}%`, background: c.bar }}
                          />
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recently Added Items */}
        <Card className="flex-1 rounded-2xl border-0 shadow-sm ring-1 ring-black/[0.025] dark:ring-white/[0.06]">
          <CardHeader className="pb-2 px-4 sm:px-6 pt-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#005cb9]" />
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
                  Recently Added
                </CardTitle>
              </div>
              <Link
                href="/inventory?sortBy=createdAt&sortOrder=desc"
                className="text-xs font-medium text-[#005cb9] hover:text-[#004a97] transition-colors flex items-center gap-0.5"
              >
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0 sm:px-6">
            {recentItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center">
                <Package className="h-7 w-7 text-slate-300" />
                <p className="text-xs text-slate-400">No items added yet</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentItems.map((item) => (
                  <li key={item.id}>
                    <Link href={`/inventory/${item.id}`} className="group flex items-center gap-3 py-2.5 hover:opacity-80 transition-opacity">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                        <Package className="h-3.5 w-3.5 text-slate-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#005cb9] transition-colors">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {item.classification?.name ?? "—"} · Added {formatDistanceToNow(item.createdAt, { addSuffix: true })}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        </div>{/* end left column */}

        {/* Open borrowals & transfers — expected return line only when set (borrows) */}
        <Card className="lg:col-span-2 rounded-2xl border-0 shadow-sm ring-1 ring-black/[0.025] dark:ring-white/[0.06]">
          <CardHeader className="space-y-1.5 pb-2 px-4 sm:px-5 pt-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
                  Borrowed or transferred out
                </CardTitle>
                {activeBorrowedCount > 0 && (
                  <Badge variant="secondary" className="rounded-full px-2 py-0 text-xs font-semibold">
                    {activeBorrowedCount}
                  </Badge>
                )}
              </div>
              <Link
                href="/deployment-history"
                className="shrink-0 text-xs font-medium text-[#005cb9] hover:text-[#004a97] transition-colors flex items-center gap-0.5"
              >
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed pr-2">
              Lists open deployments (not yet returned). Expected return and overdue alerts apply to{" "}
              <span className="font-medium text-foreground">borrowed</span> items only; transfers stay here until you
              record a return.
            </p>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0 sm:px-5 flex-1">
            {borrowedPreview.length === 0 ? (
              <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center">
                <Activity className="h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">No open borrowals or transfers</p>
                <p className="max-w-xs text-xs text-slate-400">
                  When something is out on borrow or transfer, it shows here. Expected return appears only for borrows
                  that have a due date.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {borrowedPreview.map((dep) => {
                  const isOverdue = dep.status === "OVERDUE"
                  return (
                    <li key={dep.id}>
                      <Link href={`/deployment-history/${dep.id}`}>
                        <div className={`group rounded-xl border px-3 py-2.5 transition-all hover:shadow-sm ${
                          isOverdue
                            ? "border-red-200 bg-red-50/60 hover:bg-red-50"
                            : "border-slate-100 bg-slate-50/40 hover:bg-slate-50"
                        }`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                                {dep.item?.description ?? "Unknown item"}
                              </p>
                              <div className="mt-1 flex flex-col gap-0.5">
                                <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                                  <Users className="h-3 w-3 shrink-0" />
                                  {dep.issuedTo}
                                </p>
                                <p className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                                  <MapPin className="h-3 w-3 shrink-0" />
                                  {dep.deploymentLocation}
                                </p>
                                <p className="flex items-center gap-1 text-[11px] text-slate-400">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  {formatDistanceToNow(dep.dateIssued, { addSuffix: true })}
                                </p>
                                {dep.expectedReturnAt ? (
                                  <p
                                    className={`flex items-center gap-1 truncate text-[11px] ${
                                      isOverdue ? "font-medium text-red-700" : "text-slate-500"
                                    }`}
                                  >
                                    <Calendar className="h-3 w-3 shrink-0" />
                                    Expected return {format(dep.expectedReturnAt, "MMM d, yyyy")}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <div className="shrink-0">
                              <StatusBadge status={dep.status} />
                            </div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  )
                })}
                {activeBorrowedCount > borrowedPreview.length && (
                  <li>
                    <Link
                      href="/deployment-history"
                      className="flex items-center justify-center gap-1 rounded-xl border border-dashed border-slate-200 py-2 text-xs font-medium text-slate-500 hover:border-slate-300 hover:text-slate-700 transition-colors"
                    >
                      +{activeBorrowedCount - borrowedPreview.length} more open record{activeBorrowedCount - borrowedPreview.length > 1 ? "s" : ""}
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="rounded-2xl border-0 shadow-sm ring-1 ring-black/[0.025] dark:ring-white/[0.06]">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 pt-5 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
              Recent Activity
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Latest deployment transactions</p>
          </div>
          <Link
            href="/deployment-history"
            className="text-xs font-medium text-[#005cb9] hover:text-[#004a97] transition-colors flex items-center gap-0.5 self-start sm:self-center"
          >
            See all <ChevronRight className="h-3 w-3" />
          </Link>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {recentDeployments.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <Activity className="h-8 w-8 text-slate-300" />
              <p className="text-sm text-muted-foreground">No deployment activity yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <th className="px-4 pb-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:px-6">
                      Type
                    </th>
                    <th className="px-4 pb-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:px-6">
                      Item
                    </th>
                    <th className="hidden px-4 pb-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:table-cell sm:px-6">
                      Issued To
                    </th>
                    <th className="px-4 pb-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:px-6">
                      Date
                    </th>
                    <th className="px-4 pb-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:px-6">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/60">
                  {recentDeployments.map((dep) => {
                    const activity = getActivityType(dep.status)
                    const isOverdue = dep.status === "OVERDUE"
                    return (
                      <tr
                        key={dep.id}
                        className={`group transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${isOverdue ? "bg-red-50/30" : ""}`}
                      >
                        <td className="px-4 py-3 sm:px-6">
                          <Badge
                            variant="outline"
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${activity.className}`}
                          >
                            {activity.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 sm:px-6">
                          <Link
                            href={`/deployment-history/${dep.id}`}
                            className="font-medium text-slate-700 hover:text-[#005cb9] transition-colors dark:text-slate-300"
                          >
                            {dep.item?.description ?? "Unknown Item"}
                          </Link>
                          {dep.quantity > 1 && (
                            <span className="ml-1.5 text-[11px] text-slate-400">×{dep.quantity}</span>
                          )}
                        </td>
                        <td className="hidden px-4 py-3 text-slate-500 sm:table-cell sm:px-6 text-[13px]">
                          {dep.issuedTo}
                        </td>
                        <td className="px-4 py-3 text-slate-500 sm:px-6 text-[13px] whitespace-nowrap">
                          {format(dep.deploymentDate, "MMM d, yyyy")}
                        </td>
                        <td className="px-4 py-3 sm:px-6">
                          <StatusBadge status={dep.status} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
