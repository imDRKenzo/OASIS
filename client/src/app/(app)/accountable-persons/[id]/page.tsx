"use client"

import { use, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTopLoader } from "nextjs-toploader"
import { formatPH as format } from "@/lib/date"
import {
  ArrowLeft,
  Mail,
  Briefcase,
  Building2,
  Package,
  User,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/status-badge"
import { accountablePersonsApi } from "@/lib/api-client"
import {
  parseAccountablePerson,
  parseDeploymentFull,
} from "@/lib/api-mappers"
import { useAuth } from "@/hooks/use-auth"

const avatarColors = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
  "bg-teal-600",
]

function getInitials(name: string) {
  return name
    .split(" ")
    .filter((p) => p.length > 1)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function getAvatarColor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return avatarColors[Math.abs(hash) % avatarColors.length]
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: string | null | undefined
}) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm font-medium text-slate-900">{value ?? "—"}</p>
      </div>
    </div>
  )
}

export default function AccountablePersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { start: topLoaderStart } = useTopLoader()
  const { user } = useAuth()

  const { data: raw, isLoading, isError } = useQuery({
    queryKey: ["accountable-persons", id],
    queryFn: () => accountablePersonsApi.get(id),
    enabled: !!id && !!user,
  })

  const person = useMemo(
    () => (raw ? parseAccountablePerson(raw) : null),
    [raw]
  )

  const personDeployments = useMemo(() => {
    if (!raw || typeof raw !== "object") return []
    const o = raw as Record<string, unknown>
    if (!Array.isArray(o.deployments)) return []
    return o.deployments.map(parseDeploymentFull)
  }, [raw])

  const activeDeployments = personDeployments.filter(
    (d) => d.status !== "RETURNED"
  )
  const pastDeployments = personDeployments.filter(
    (d) => d.status === "RETURNED"
  )

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        Loading…
      </div>
    )
  }

  if (isError || !person) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <p className="text-lg text-slate-500">Person not found</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => {
            topLoaderStart()
            router.push("/accountable-persons")
          }}
        >
          Back to Accountable Persons
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/accountable-persons">
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Person Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
              <InfoRow icon={User} label="Name" value={person.name} />
              <InfoRow icon={Briefcase} label="Position" value={person.position} />
              <InfoRow icon={Building2} label="Department" value={person.department} />
              <InfoRow icon={Mail} label="Contact" value={person.contactInfo} />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-6">
              <Avatar className="h-24 w-24">
                <AvatarFallback
                  className={`${getAvatarColor(person.name)} text-3xl font-bold text-white`}
                >
                  {getInitials(person.name)}
                </AvatarFallback>
              </Avatar>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Active Deployments</CardTitle>
        </CardHeader>
        <CardContent>
          {activeDeployments.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center rounded-lg border-2 border-dashed text-slate-400">
              <Package className="mb-2 h-8 w-8" />
              <p className="text-sm">No active deployments</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[600px]">
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Item Description</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Date Issued</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Issuance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeDeployments.map((dep) => {
                    const item = dep.item
                    return (
                      <TableRow key={dep.id} className="hover:bg-slate-50">
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {item?.description ?? "Unknown Item"}
                            </p>
                            {item && (
                              <p className="text-xs text-slate-500">
                                {item.classification?.name ?? "—"}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {dep.deploymentLocation}
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(dep.dateIssued, "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.status} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.issuanceStatus} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Past Deployments</CardTitle>
        </CardHeader>
        <CardContent>
          {pastDeployments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No past deployment records
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Item Description</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Date Issued</TableHead>
                    <TableHead>Date Returned</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Issuance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pastDeployments.map((dep) => {
                    const item = dep.item
                    return (
                      <TableRow key={dep.id} className="hover:bg-slate-50">
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {item?.description ?? "Unknown Item"}
                            </p>
                            {item && (
                              <p className="text-xs text-slate-500">
                                {item.classification?.name ?? "—"}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {dep.deploymentLocation}
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(dep.dateIssued, "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell className="text-sm">
                          {dep.dateReturned
                            ? format(dep.dateReturned, "MMM dd, yyyy")
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.status} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={dep.issuanceStatus} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
