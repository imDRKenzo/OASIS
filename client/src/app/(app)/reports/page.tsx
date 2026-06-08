"use client"

import { useState, useMemo, useTransition } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  FileText,
  BarChart3,
  X,
  Users,
  Clock,
} from "lucide-react"
import { differenceInDays } from "date-fns"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"
import {
  itemsApi,
  classificationsApi,
  deploymentsApi,
  accountablePersonsApi,
} from "@/lib/api-client"
import {
  parseItemWithClassification,
  parseClassification,
  parseDeploymentFull,
  parseAccountablePerson,
} from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"
import { FilterTransitionSurface } from "@/components/filter-transition"
import {
  ReportsStatDetailDialog,
  type StatDetailState,
} from "@/components/reports-stat-detail-dialog"

type ReportType = "inventory-summary" | "deployment-history" | "items-by-person"

const STATUS_LABELS: Record<string, string> = {
  all: "All",
  SERVICEABLE: "Serviceable",
  UNSERVICEABLE: "Unserviceable",
  DEPLOYED: "Deployed",
  ON_HOLD: "On Hold",
  BORROWED: "Borrowed",
  DONATED: "Donated",
  TRANSFERRED: "Transferred",
  RETURNED: "Returned",
  OVERDUE: "Overdue",
}

function StatCard({
  label,
  value,
  sub,
  colorClass = "text-foreground",
  onDetail,
}: {
  label: string
  value: string | number
  sub?: string
  colorClass?: string
  /** Opens the summary dialog when set */
  onDetail?: () => void
}) {
  const interactive = !!onDetail
  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      title={interactive ? "View breakdown" : undefined}
      onClick={interactive ? onDetail : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onDetail?.()
              }
            }
          : undefined
      }
      className={cn(
        "rounded-xl border border-border/80 bg-card p-4 shadow-sm",
        interactive &&
          "cursor-pointer transition-colors hover:border-primary/35 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      )}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tracking-tight", colorClass)}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

export default function ReportsPage() {
  const { user } = useAuth()
  const [isFilterPending, startFilterTransition] = useTransition()

  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ["items", "reports"],
    queryFn: async () => {
      const r = await itemsApi.list({ page: 1, limit: 500 })
      return r.data.map(parseItemWithClassification)
    },
    enabled: !!user,
  })

  const { data: classifications = [], isLoading: classificationsLoading } = useQuery({
    queryKey: ["classifications"],
    queryFn: async () => (await classificationsApi.list()).map(parseClassification),
    enabled: !!user,
  })

  const { data: deploymentHistory = [], isLoading: deploymentsLoading } = useQuery({
    queryKey: ["deployments"],
    queryFn: async () => (await deploymentsApi.list()).map(parseDeploymentFull),
    enabled: !!user,
  })

  const { data: accountablePersons = [], isLoading: personsLoading } = useQuery({
    queryKey: ["accountable-persons"],
    queryFn: async () => (await accountablePersonsApi.list()).map(parseAccountablePerson),
    enabled: !!user,
  })

  const [reportType, setReportType] = useState<ReportType>("inventory-summary")
  const [classificationFilter, setClassificationFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [generated, setGenerated] = useState(false)
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null)
  const [statDetail, setStatDetail] = useState<StatDetailState | null>(null)

  const isPageLoading =
    itemsLoading || classificationsLoading || deploymentsLoading || personsLoading

  const hasActiveFilters =
    classificationFilter !== "all" || statusFilter !== "all" || !!dateFrom || !!dateTo

  const resetFilters = () => {
    startFilterTransition(() => {
      setClassificationFilter("all")
      setStatusFilter("all")
      setDateFrom("")
      setDateTo("")
      setGenerated(false)
    })
  }

  const filteredItems = useMemo(() => {
    let result = [...items]
    if (classificationFilter !== "all") {
      const c = classifications.find((x) => x.name === classificationFilter)
      if (c) result = result.filter((i) => i.classificationId === c.id)
    }
    if (statusFilter !== "all") {
      result = result.filter((i) => i.status === statusFilter)
    }
    if (dateFrom) {
      const from = new Date(dateFrom)
      result = result.filter((i) => i.deliveryDate >= from)
    }
    if (dateTo) {
      const to = new Date(dateTo)
      to.setHours(23, 59, 59, 999)
      result = result.filter((i) => i.deliveryDate <= to)
    }
    return result
  }, [items, classifications, classificationFilter, statusFilter, dateFrom, dateTo])

  const filteredDeployments = useMemo(() => {
    let result = [...deploymentHistory]
    if (statusFilter !== "all") {
      result = result.filter((d) => d.status === statusFilter)
    }
    if (classificationFilter !== "all") {
      const c = classifications.find((x) => x.name === classificationFilter)
      if (c) {
        result = result.filter((d) => d.item?.classificationId === c.id)
      }
    }
    if (dateFrom) {
      const from = new Date(dateFrom)
      result = result.filter((d) => d.deploymentDate >= from)
    }
    if (dateTo) {
      const to = new Date(dateTo)
      to.setHours(23, 59, 59, 999)
      result = result.filter((d) => d.deploymentDate <= to)
    }
    return result
  }, [deploymentHistory, classifications, statusFilter, classificationFilter, dateFrom, dateTo])

  const inventorySummary = useMemo(() => {
    const grouped: Record<string, {
      classification: string
      total: number
      totalValue: number
      serviceable: number
      unserviceable: number
      deployed: number
      onHold: number
    }> = {}
    filteredItems.forEach((item) => {
      const catName =
        item.classification?.name ??
        classifications.find((c) => c.id === item.classificationId)?.name ??
        "Unknown"
      if (!grouped[catName]) {
        grouped[catName] = { classification: catName, total: 0, totalValue: 0, serviceable: 0, unserviceable: 0, deployed: 0, onHold: 0 }
      }
      grouped[catName].total += item.quantity
      grouped[catName].totalValue += (item.unitValue ?? 0) * item.quantity
      if (item.status === "SERVICEABLE") grouped[catName].serviceable += item.quantity
      else if (item.status === "UNSERVICEABLE") grouped[catName].unserviceable += item.quantity
      else if (item.status === "DEPLOYED") grouped[catName].deployed += item.quantity
      else if (item.status === "ON_HOLD") grouped[catName].onHold += item.quantity
    })
    return Object.values(grouped)
  }, [filteredItems, classifications])

  const grandTotals = useMemo(() => {
    return inventorySummary.reduce(
      (acc, row) => ({
        total: acc.total + row.total,
        totalValue: acc.totalValue + row.totalValue,
        serviceable: acc.serviceable + row.serviceable,
        unserviceable: acc.unserviceable + row.unserviceable,
        deployed: acc.deployed + row.deployed,
        onHold: acc.onHold + row.onHold,
      }),
      { total: 0, totalValue: 0, serviceable: 0, unserviceable: 0, deployed: 0, onHold: 0 }
    )
  }, [inventorySummary])

  // Items by Person: grouped by permanent custodian (item.accountablePersonId)
  const itemsByPerson = useMemo(() => {
    const personMap: Record<string, {
      person: { id: string; name: string; position: string; department: string | null }
      items: typeof filteredItems
    }> = {}
    filteredItems.forEach((item) => {
      const person = accountablePersons.find((p) => p.id === item.accountablePersonId)
      if (!person) return
      if (!personMap[person.id]) {
        personMap[person.id] = { person, items: [] }
      }
      personMap[person.id].items.push(item)
    })
    return Object.values(personMap).sort((a, b) =>
      a.person.name.localeCompare(b.person.name)
    )
  }, [filteredItems, accountablePersons])

  const statusOptions =
    reportType === "deployment-history"
      ? ["BORROWED", "DONATED", "TRANSFERRED", "RETURNED", "OVERDUE"]
      : ["SERVICEABLE", "UNSERVICEABLE", "DEPLOYED", "ON_HOLD"]

  // Per-report summary stats
  const inventoryStats = useMemo(() => ({
    total: grandTotals.total,
    totalValue: grandTotals.totalValue,
    serviceable: grandTotals.serviceable,
    deployed: grandTotals.deployed,
    attention: grandTotals.unserviceable + grandTotals.onHold,
    classificationCount: inventorySummary.length,
  }), [grandTotals, inventorySummary])

  const deploymentStats = useMemo(() => ({
    total: filteredDeployments.length,
    active: filteredDeployments.filter((d) => d.status !== "RETURNED").length,
    returned: filteredDeployments.filter((d) => d.status === "RETURNED").length,
    overdue: filteredDeployments.filter((d) => d.status === "OVERDUE").length,
  }), [filteredDeployments])

  const personStats = useMemo(() => ({
    persons: itemsByPerson.length,
    items: itemsByPerson.reduce((s, g) => s + g.items.length, 0),
    totalQty: itemsByPerson.reduce((s, g) => s + g.items.reduce((ss, i) => ss + i.quantity, 0), 0),
    totalValue: itemsByPerson.reduce(
      (s, g) => s + g.items.reduce((ss, i) => ss + (i.unitValue ?? 0) * i.quantity, 0),
      0
    ),
  }), [itemsByPerson])

  const itemsServiceable = useMemo(
    () => filteredItems.filter((i) => i.status === "SERVICEABLE"),
    [filteredItems]
  )
  const itemsDeployed = useMemo(
    () => filteredItems.filter((i) => i.status === "DEPLOYED"),
    [filteredItems]
  )
  const itemsUnserviceable = useMemo(
    () => filteredItems.filter((i) => i.status === "UNSERVICEABLE"),
    [filteredItems]
  )
  const itemsOnHold = useMemo(
    () => filteredItems.filter((i) => i.status === "ON_HOLD"),
    [filteredItems]
  )

  const deploymentsActiveList = useMemo(
    () => filteredDeployments.filter((d) => d.status !== "RETURNED"),
    [filteredDeployments]
  )
  const deploymentsReturnedList = useMemo(
    () => filteredDeployments.filter((d) => d.status === "RETURNED"),
    [filteredDeployments]
  )
  const deploymentsOverdueList = useMemo(
    () => filteredDeployments.filter((d) => d.status === "OVERDUE"),
    [filteredDeployments]
  )

  const deploymentCountsByStatus = useMemo(() => {
    const m: Record<string, number> = {}
    for (const d of filteredDeployments) {
      m[d.status] = (m[d.status] ?? 0) + 1
    }
    return m
  }, [filteredDeployments])

  const statDetailData = useMemo(
    () => ({
      classifications,
      inventorySummary,
      grandTotals,
      filteredItems,
      filteredDeployments,
      deploymentCountsByStatus,
      deploymentsActiveList,
      deploymentsReturnedList,
      deploymentsOverdueList,
      itemsServiceable,
      itemsDeployed,
      itemsUnserviceable,
      itemsOnHold,
      itemsByPerson,
      itemsLookup: items,
      accountablePersons,
    }),
    [
      classifications,
      inventorySummary,
      grandTotals,
      filteredItems,
      filteredDeployments,
      deploymentCountsByStatus,
      deploymentsActiveList,
      deploymentsReturnedList,
      deploymentsOverdueList,
      itemsServiceable,
      itemsDeployed,
      itemsUnserviceable,
      itemsOnHold,
      itemsByPerson,
      items,
      accountablePersons,
    ]
  )

  const handleGenerate = () => {
    startFilterTransition(() => {
      setGenerated(true)
      setGeneratedAt(new Date())
    })
    toast.success("Report generated")
  }

  const reportTitles: Record<ReportType, string> = {
    "inventory-summary": "Inventory Summary Report",
    "deployment-history": "Deployment History Report",
    "items-by-person": "Items by Accountable Person",
  }

  if (isPageLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-32 rounded-md" />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageToolbar description="Run reports from live inventory and deployment data." />

      {/* Report Type Tabs */}
      <Tabs
        value={reportType}
        onValueChange={(v) => {
          if (!v) return
          startFilterTransition(() => {
            setReportType(v as ReportType)
            setGenerated(false)
            setStatusFilter("all")
          })
        }}
      >
        <TabsList className="flex h-auto min-h-9 w-full max-w-full flex-nowrap justify-start gap-0 overflow-x-auto overflow-y-hidden rounded-lg p-[3px] [-webkit-overflow-scrolling:touch] [scrollbar-width:none] sm:h-8 sm:grid sm:grid-cols-3 sm:overflow-visible [&::-webkit-scrollbar]:hidden">
          <TabsTrigger
            value="inventory-summary"
            className="flex-none shrink-0 gap-2 whitespace-nowrap px-3 py-2 sm:h-[calc(100%-1px)] sm:min-w-0 sm:flex-1 sm:px-1.5 sm:py-0.5"
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            Inventory Summary
          </TabsTrigger>
          <TabsTrigger
            value="deployment-history"
            className="flex-none shrink-0 gap-2 whitespace-nowrap px-3 py-2 sm:h-[calc(100%-1px)] sm:min-w-0 sm:flex-1 sm:px-1.5 sm:py-0.5"
          >
            <FileText className="h-4 w-4 shrink-0" />
            Deployment History
          </TabsTrigger>
          <TabsTrigger
            value="items-by-person"
            className="flex-none shrink-0 gap-2 whitespace-nowrap px-3 py-2 sm:h-[calc(100%-1px)] sm:min-w-0 sm:flex-1 sm:px-1.5 sm:py-0.5"
          >
            <Users className="h-4 w-4 shrink-0" />
            Items by Person
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filter Bar */}
      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Classification */}
            <Select
              value={classificationFilter}
              onValueChange={(v) => {
                if (!v) return
                startFilterTransition(() => {
                  setClassificationFilter(v)
                  setGenerated(false)
                })
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-auto">
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Classification</span>
                <span className="shrink-0 text-muted-foreground/30">·</span>
                <SelectValue placeholder="All">
                  {(v: string | null) => (v === "all" || !v) ? "All" : v}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {classifications.map((c) => (
                  <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Status */}
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                if (!v) return
                startFilterTransition(() => {
                  setStatusFilter(v)
                  setGenerated(false)
                })
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-auto">
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Status</span>
                <span className="shrink-0 text-muted-foreground/30">·</span>
                <SelectValue placeholder="All">
                  {(v: string | null) => v ? (STATUS_LABELS[v] ?? v) : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {statusOptions.map((s) => (
                  <SelectItem key={s} value={s}>{STATUS_LABELS[s] ?? s}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Date range */}
            <div className="flex items-center gap-1.5 h-9 w-full sm:w-auto rounded-md border border-input bg-background px-3 text-sm shadow-sm">
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">From</span>
              <span className="shrink-0 text-muted-foreground/30">·</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  startFilterTransition(() => {
                    setDateFrom(e.target.value)
                    setGenerated(false)
                  })
                }}
                className="min-w-0 w-full bg-transparent text-sm outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 h-9 w-full sm:w-auto rounded-md border border-input bg-background px-3 text-sm shadow-sm">
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">To</span>
              <span className="shrink-0 text-muted-foreground/30">·</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  startFilterTransition(() => {
                    setDateTo(e.target.value)
                    setGenerated(false)
                  })
                }}
                className="min-w-0 w-full bg-transparent text-sm outline-none"
              />
            </div>

            {/* Reset */}
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}

            {/* Generate */}
            <Button
              className="ml-auto h-9 w-full bg-primary hover:bg-primary/90 sm:w-auto"
              onClick={handleGenerate}
            >
              <BarChart3 className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Pre-generate placeholder */}
      {!generated && (
        <Card className="rounded-2xl border-dashed border-border/60 bg-muted/20 shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-20 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <BarChart3 className="h-8 w-8 text-muted-foreground/40" />
            </div>
            <div>
              <p className="font-semibold text-muted-foreground">No report generated yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground/70">
                Set your filters above and click{" "}
                <strong className="text-foreground/70">Generate Report</strong> to view results.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generated report */}
      {generated && (
        <FilterTransitionSurface active={isFilterPending} className="space-y-4">
          {/* Stats strip */}
          {reportType === "inventory-summary" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <StatCard
                label="Total Units"
                value={inventoryStats.total}
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "total-units" })}
              />
              <StatCard
                label="Total Value"
                value={`₱${inventoryStats.totalValue.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`}
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "total-value" })}
              />
              <StatCard
                label="Serviceable"
                value={inventoryStats.serviceable}
                colorClass="text-emerald-600"
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "serviceable" })}
              />
              <StatCard
                label="Deployed"
                value={inventoryStats.deployed}
                colorClass="text-primary"
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "deployed" })}
              />
              <StatCard
                label="Needs Attention"
                value={inventoryStats.attention}
                sub="Unserviceable + On Hold"
                colorClass={inventoryStats.attention > 0 ? "text-red-500" : "text-muted-foreground"}
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "attention" })}
              />
              <StatCard
                label="Classifications"
                value={inventoryStats.classificationCount}
                onDetail={() => setStatDetail({ report: "inventory-summary", key: "classifications" })}
              />
            </div>
          )}

          {reportType === "deployment-history" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard
                label="Total Records"
                value={deploymentStats.total}
                onDetail={() => setStatDetail({ report: "deployment-history", key: "total" })}
              />
              <StatCard
                label="Active"
                value={deploymentStats.active}
                colorClass="text-primary"
                onDetail={() => setStatDetail({ report: "deployment-history", key: "active" })}
              />
              <StatCard
                label="Returned"
                value={deploymentStats.returned}
                colorClass="text-emerald-600"
                onDetail={() => setStatDetail({ report: "deployment-history", key: "returned" })}
              />
              <StatCard
                label="Overdue"
                value={deploymentStats.overdue}
                colorClass={deploymentStats.overdue > 0 ? "text-red-500" : "text-muted-foreground"}
                onDetail={() => setStatDetail({ report: "deployment-history", key: "overdue" })}
              />
            </div>
          )}

          {reportType === "items-by-person" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard
                label="Accountable Persons"
                value={personStats.persons}
                onDetail={() => setStatDetail({ report: "items-by-person", key: "persons" })}
              />
              <StatCard
                label="Item Entries"
                value={personStats.items}
                onDetail={() => setStatDetail({ report: "items-by-person", key: "entries" })}
              />
              <StatCard
                label="Total Units"
                value={personStats.totalQty}
                onDetail={() => setStatDetail({ report: "items-by-person", key: "units" })}
              />
              <StatCard
                label="Total Value"
                value={`₱${personStats.totalValue.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`}
                onDetail={() => setStatDetail({ report: "items-by-person", key: "value" })}
              />
            </div>
          )}

          {/* Report table card */}
          <Card className="rounded-xl border-border/80 shadow-sm">
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  {reportTitles[reportType]}
                </CardTitle>
                {generatedAt && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Generated {format(generatedAt, "MMM dd, yyyy 'at' h:mm a")}
                  </p>
                )}
              </div>
              <Badge variant="secondary" className="w-fit shrink-0 text-xs">
                {reportType === "inventory-summary" && `${inventorySummary.length} classifications`}
                {reportType === "deployment-history" && `${filteredDeployments.length} records`}
                {reportType === "items-by-person" && `${itemsByPerson.length} persons`}
              </Badge>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto rounded-b-xl">
                {/* ── Inventory Summary ── */}
                {reportType === "inventory-summary" && (
                  <Table className="min-w-[780px]">
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="pl-6">Classification</TableHead>
                        <TableHead className="text-center">Total Qty</TableHead>
                        <TableHead className="text-right">Total Value</TableHead>
                        <TableHead className="text-center text-emerald-700">Serviceable</TableHead>
                        <TableHead className="text-center text-red-600">Unserviceable</TableHead>
                        <TableHead className="text-center text-primary">Deployed</TableHead>
                        <TableHead className="text-center text-amber-600">On Hold</TableHead>
                        <TableHead className="text-center">% of Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventorySummary.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                            <BarChart3 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
                            No data matches the selected filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        <>
                          {inventorySummary.map((row) => (
                            <TableRow key={row.classification} className="hover:bg-muted/30">
                              <TableCell className="pl-6 font-medium">{row.classification}</TableCell>
                              <TableCell className="text-center font-medium">{row.total}</TableCell>
                              <TableCell className="text-right text-sm">
                                ₱{row.totalValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-center">
                                <span className="font-medium text-emerald-600">{row.serviceable}</span>
                              </TableCell>
                              <TableCell className="text-center">
                                <span className={cn("font-medium", row.unserviceable > 0 ? "text-red-600" : "text-muted-foreground/40")}>
                                  {row.unserviceable}
                                </span>
                              </TableCell>
                              <TableCell className="text-center">
                                <span className="font-medium text-primary">{row.deployed}</span>
                              </TableCell>
                              <TableCell className="text-center">
                                <span className={cn("font-medium", row.onHold > 0 ? "text-amber-600" : "text-muted-foreground/40")}>
                                  {row.onHold}
                                </span>
                              </TableCell>
                              <TableCell className="text-center text-sm text-muted-foreground">
                                {grandTotals.total > 0
                                  ? `${Math.round((row.total / grandTotals.total) * 100)}%`
                                  : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="border-t-2 bg-muted/60 font-semibold hover:bg-muted/60">
                            <TableCell className="pl-6">Grand Total</TableCell>
                            <TableCell className="text-center">{grandTotals.total}</TableCell>
                            <TableCell className="text-right">
                              ₱{grandTotals.totalValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-center text-emerald-600">{grandTotals.serviceable}</TableCell>
                            <TableCell className="text-center text-red-600">{grandTotals.unserviceable}</TableCell>
                            <TableCell className="text-center text-primary">{grandTotals.deployed}</TableCell>
                            <TableCell className="text-center text-amber-600">{grandTotals.onHold}</TableCell>
                            <TableCell className="text-center">100%</TableCell>
                          </TableRow>
                        </>
                      )}
                    </TableBody>
                  </Table>
                )}

                {/* ── Deployment History ── */}
                {reportType === "deployment-history" && (
                  <Table className="min-w-[1020px]">
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="pl-6">Item</TableHead>
                        <TableHead>Classification</TableHead>
                        <TableHead className="text-center">Qty</TableHead>
                        <TableHead>Deployed To</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Date Deployed</TableHead>
                        <TableHead>Date Returned</TableHead>
                        <TableHead className="text-center">Days</TableHead>
                        <TableHead>Issuance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDeployments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="h-32 text-center text-muted-foreground">
                            <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
                            No deployment records match the selected filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDeployments.map((dep) => {
                          const item = dep.item ?? items.find((i) => i.id === dep.itemId)
                          const person =
                            dep.accountablePerson ??
                            accountablePersons.find((p) => p.id === dep.accountablePersonId)
                          const endDate = dep.dateReturned ?? new Date()
                          const days = differenceInDays(endDate, dep.deploymentDate)
                          const isOverdue =
                            dep.status !== "RETURNED" && days > 90
                          return (
                            <TableRow key={dep.id} className="hover:bg-muted/30">
                              <TableCell className="max-w-[200px] truncate pl-6 font-medium">
                                {item?.description ?? "Unknown"}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {item?.classification?.name ??
                                  classifications.find((c) => c.id === item?.classificationId)?.name ??
                                  "—"}
                              </TableCell>
                              <TableCell className="text-center text-sm font-medium">
                                {dep.quantity}
                              </TableCell>
                              <TableCell className="text-sm">
                                {person?.name ?? dep.issuedTo}
                              </TableCell>
                              <TableCell className="max-w-[150px] truncate text-sm text-muted-foreground">
                                {dep.deploymentLocation}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {format(dep.deploymentDate, "MMM dd, yyyy")}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {dep.dateReturned
                                  ? format(dep.dateReturned, "MMM dd, yyyy")
                                  : "—"}
                              </TableCell>
                              <TableCell className="text-center text-sm">
                                <span className={cn(isOverdue ? "font-semibold text-red-500" : "text-muted-foreground")}>
                                  {days}d
                                </span>
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={dep.issuanceStatus} />
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={dep.status} />
                              </TableCell>
                            </TableRow>
                          )
                        })
                      )}
                    </TableBody>
                  </Table>
                )}

                {/* ── Items by Accountable Person ── */}
                {reportType === "items-by-person" && (
                  <Table className="min-w-[900px]">
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="pl-6">Accountable Person</TableHead>
                        <TableHead>Position</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Item Description</TableHead>
                        <TableHead>Classification</TableHead>
                        <TableHead className="text-center">Qty</TableHead>
                        <TableHead className="text-right">Unit Value</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itemsByPerson.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                            <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
                            No items match the selected filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        itemsByPerson.flatMap((group) =>
                          group.items.map((item, idx) => (
                            <TableRow
                              key={`${group.person.id}-${item.id}`}
                              className={cn("hover:bg-muted/30", idx === 0 && "border-t-2")}
                            >
                              {idx === 0 ? (
                                <>
                                  <TableCell
                                    rowSpan={group.items.length}
                                    className="pl-6 align-top font-medium"
                                  >
                                    {group.person.name}
                                  </TableCell>
                                  <TableCell
                                    rowSpan={group.items.length}
                                    className="align-top text-sm text-muted-foreground"
                                  >
                                    {group.person.position}
                                  </TableCell>
                                  <TableCell
                                    rowSpan={group.items.length}
                                    className="align-top text-sm text-muted-foreground"
                                  >
                                    {group.person.department ?? "—"}
                                  </TableCell>
                                </>
                              ) : null}
                              <TableCell className="max-w-[220px] truncate text-sm font-medium">
                                {item.description}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {item.classification?.name ??
                                  classifications.find((c) => c.id === item.classificationId)?.name ??
                                  "—"}
                              </TableCell>
                              <TableCell className="text-center text-sm">
                                {item.quantity}
                              </TableCell>
                              <TableCell className="text-right text-sm text-muted-foreground">
                                {item.unitValue
                                  ? `₱${item.unitValue.toLocaleString("en-PH")}`
                                  : "—"}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={item.status} />
                              </TableCell>
                            </TableRow>
                          ))
                        )
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </FilterTransitionSurface>
      )}

      <ReportsStatDetailDialog
        open={!!statDetail}
        onOpenChange={(open) => {
          if (!open) setStatDetail(null)
        }}
        detail={statDetail}
        data={statDetailData}
      />
    </div>
  )
}
