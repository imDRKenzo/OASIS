"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const statusColors: Record<string, string> = {
  SERVICEABLE: "bg-emerald-50 text-emerald-700 border-emerald-200/60 shadow-emerald-100/50",
  UNSERVICEABLE: "bg-red-50 text-red-700 border-red-200/60 shadow-red-100/50",
  DEPLOYED: "bg-[#eaf2ff] text-[#005cb9] border-[#bfdbfe]/60 shadow-[#dbeafe]/50",
  ON_HOLD: "bg-amber-50 text-amber-700 border-amber-200/60 shadow-amber-100/50",
  BORROWED: "bg-amber-50 text-amber-700 border-amber-200/60 shadow-amber-100/50",
  DONATED: "bg-indigo-50 text-indigo-700 border-indigo-200/60 shadow-indigo-100/50",
  TRANSFERRED: "bg-cyan-50 text-cyan-700 border-cyan-200/60 shadow-cyan-100/50",
  RETURNED: "bg-emerald-50 text-emerald-700 border-emerald-200/60 shadow-emerald-100/50",
  OVERDUE: "bg-red-50 text-red-700 border-red-200/60 shadow-red-100/50",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200/60 shadow-amber-100/50",
  APPROVED: "bg-[#eaf2ff] text-[#005cb9] border-[#bfdbfe]/60 shadow-[#dbeafe]/50",
  OUT: "bg-orange-50 text-orange-700 border-orange-200/60 shadow-orange-100/50",
  CANCELLED: "bg-red-50 text-red-700 border-red-200/60 shadow-red-100/50",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200/60 shadow-emerald-100/50",
  INACTIVE: "bg-slate-100 text-slate-500 border-slate-200/60 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  ADMIN: "bg-indigo-50 text-indigo-700 border-indigo-200/60 shadow-indigo-100/50",
  STAFF: "bg-[#eaf2ff] text-[#005cb9] border-[#bfdbfe]/60 shadow-[#dbeafe]/50",
  VIEWER: "bg-slate-100 text-slate-600 border-slate-200/60 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
}

const statusLabels: Record<string, string> = {
  ON_HOLD: "On Hold",
}

export function StatusBadge({
  status,
  className,
}: {
  status: string
  className?: string
}) {
  const colorClass =
    statusColors[status] ??
    "bg-slate-100 text-slate-600 border-slate-200/60 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"

  const label =
    statusLabels[status] ?? (status.charAt(0) + status.slice(1).toLowerCase())

  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm",
        colorClass,
        className
      )}
    >
      {label}
    </Badge>
  )
}
