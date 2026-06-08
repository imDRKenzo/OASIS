"use client"

import { useState, useMemo, useTransition } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import {
  UserPlus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Users,
  WifiOff,
} from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { EmptyState } from "@/components/ui/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { accountablePersonsApi } from "@/lib/api-client"
import { useAuth } from "@/hooks/use-auth"
import { AccountablePerson } from "@/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { FilterTransitionSurface } from "@/components/filter-transition"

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

type PersonWithCounts = AccountablePerson & {
  _count: { activeDeployments: number; itemsHeld: number }
}

export default function AccountablePersonsPage() {
  const { user } = useAuth()
  const [isFilterPending, startFilterTransition] = useTransition()
  const canManagePeople = user?.role === "ADMIN" || user?.role === "STAFF"
  const queryClient = useQueryClient()

  const { data: persons = [], isError, isLoading } = useQuery({
    queryKey: ["accountable-persons"],
    queryFn: async () => {
      const raw = await accountablePersonsApi.list()
      return raw as PersonWithCounts[]
    },
    enabled: !!user,
  })

  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [addOpen, setAddOpen] = useState(false)
  const [editPerson, setEditPerson] = useState<AccountablePerson | null>(null)
  const [deletePerson, setDeletePerson] = useState<PersonWithCounts | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const debouncedSearch = useDebouncedValue(search, 300)

  const [form, setForm] = useState({
    name: "",
    position: "",
    department: "",
    contactInfo: "",
  })

  const resetForm = () =>
    setForm({ name: "", position: "", department: "", contactInfo: "" })

  const filtered = useMemo(() => {
    let list = persons
    if (debouncedSearch) {
      const s = debouncedSearch.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          p.position.toLowerCase().includes(s) ||
          (p.department?.toLowerCase().includes(s) ?? false) ||
          (p.contactInfo?.toLowerCase().includes(s) ?? false)
      )
    }
    return list
  }, [persons, debouncedSearch])

  const totalPages = Math.ceil(filtered.length / perPage)
  const paginated = filtered.slice((page - 1) * perPage, page * perPage)

  const isPersonFormComplete =
    !!form.name.trim() &&
    !!form.position.trim() &&
    !!form.department.trim() &&
    !!form.contactInfo.trim()

  const handleAdd = async () => {
    if (!canManagePeople) { toast.error("Viewer accounts are read-only"); return }
    if (!isPersonFormComplete) {
      toast.error("Please complete all required fields")
      return
    }
    try {
      setIsSaving(true)
      await accountablePersonsApi.create({
        name: form.name.trim(),
        position: form.position.trim(),
        department: form.department.trim(),
        contactInfo: form.contactInfo.trim(),
      })
      await queryClient.invalidateQueries({ queryKey: ["accountable-persons"] })
      setAddOpen(false)
      resetForm()
      toast.success("Person added successfully")
    } catch {
      toast.error("Failed to add person")
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!canManagePeople) { toast.error("Viewer accounts are read-only"); return }
    if (!editPerson) return
    if (!isPersonFormComplete) {
      toast.error("Please complete all required fields")
      return
    }
    try {
      setIsSaving(true)
      await accountablePersonsApi.update(editPerson.id, {
        name: form.name.trim(),
        position: form.position.trim(),
        department: form.department.trim(),
        contactInfo: form.contactInfo.trim(),
      })
      await queryClient.invalidateQueries({ queryKey: ["accountable-persons"] })
      setEditPerson(null)
      resetForm()
      toast.success("Person updated successfully")
    } catch {
      toast.error("Failed to update person")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!canManagePeople) { toast.error("Viewer accounts are read-only"); return }
    if (!deletePerson) return
    if ((deletePerson._count?.itemsHeld ?? 0) > 0 || (deletePerson._count?.activeDeployments ?? 0) > 0) {
      toast.error(
        "Cannot delete — this person still has items under custody or active deployments. Reassign them first."
      )
      return
    }
    try {
      setIsDeleting(true)
      await accountablePersonsApi.remove(deletePerson.id)
      await queryClient.invalidateQueries({ queryKey: ["accountable-persons"] })
      setDeletePerson(null)
      toast.success("Person removed")
    } catch {
      toast.error("Failed to delete person")
    } finally {
      setIsDeleting(false)
    }
  }

  const openEdit = (person: AccountablePerson) => {
    setForm({
      name: person.name,
      position: person.position,
      department: person.department ?? "",
      contactInfo: person.contactInfo ?? "",
    })
    setEditPerson(person)
  }

  const personFormFields = (
    <div className="space-y-4 py-3">
      <div className="rounded-xl border bg-slate-50/40 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Identity</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Name *</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
              className="bg-white"
            />
          </div>
          <div className="space-y-2">
            <Label>Position *</Label>
            <Input
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              placeholder="e.g., IT Officer III"
              className="bg-white"
            />
          </div>
        </div>
      </div>
      <div className="rounded-xl border bg-slate-50/40 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Organization & contact</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Department *</Label>
            <Input
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="e.g., DICT Nueva Vizcaya"
              className="bg-white"
            />
          </div>
          <div className="space-y-2">
            <Label>Contact info *</Label>
            <Input
              value={form.contactInfo}
              onChange={(e) => setForm({ ...form, contactInfo: e.target.value })}
              placeholder="Email or phone"
              className="bg-white"
            />
          </div>
        </div>
      </div>
    </div>
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-80" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-full sm:w-28" />
            </div>
            <div className="space-y-2 rounded-xl border border-border/80 p-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {isError ? (
        <Callout variant="destructive" icon={WifiOff} title="Could not load accountable persons">
          Ensure the API is running and you are signed in, then try again.
        </Callout>
      ) : null}
      {!canManagePeople ? (
        <Callout title="Viewer Mode" className="border-[#bfdbfe] bg-[#eaf2ff] text-[#1e3a8a]">
          You have read-only access. Adding, editing, and deleting accountable persons is disabled.
        </Callout>
      ) : null}

      <PageToolbar description="People accountable for inventory and deployments.">
        {canManagePeople ? (
          <Button onClick={() => { resetForm(); setAddOpen(true) }} className="w-full sm:w-auto">
            <UserPlus className="mr-2 h-4 w-4" /> Add Person
          </Button>
        ) : null}
      </PageToolbar>

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by name, position, department, or contact…"
                value={search}
                onChange={(e) => {
                  startFilterTransition(() => {
                    setSearch(e.target.value)
                    setPage(1)
                  })
                }}
                className="pl-9"
              />
            </div>
            <Select
              value={perPage.toString()}
              onValueChange={(v) => {
                if (!v) return
                startFilterTransition(() => {
                  setPerPage(parseInt(v, 10))
                  setPage(1)
                })
              }}
            >
              <SelectTrigger className="w-full sm:w-auto">
                <span className="text-xs font-semibold text-muted-foreground shrink-0">Rows</span>
                <span className="text-muted-foreground/30 shrink-0">·</span>
                <SelectValue>{(v: string | null) => v ?? null}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5 rows</SelectItem>
                <SelectItem value="10">10 rows</SelectItem>
                <SelectItem value="20">20 rows</SelectItem>
                <SelectItem value="50">50 rows</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <FilterTransitionSurface active={isFilterPending}>
          <div className="overflow-x-auto rounded-lg border border-border/80">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Name</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-center">Items Held</TableHead>
                  <TableHead className="text-center">Active Deployments</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-40 p-0">
                      <EmptyState
                        icon={Users}
                        title={debouncedSearch ? "No results found" : "No accountable persons yet"}
                        description={
                          debouncedSearch
                            ? "Try adjusting your search."
                            : "Add a person who can be assigned as a custodian or deployment recipient."
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((person) => {
                    const p = person as PersonWithCounts
                    const activeCount = p._count?.activeDeployments ?? 0
                    const itemCount = p._count?.itemsHeld ?? 0
                    return (
                      <TableRow key={p.id} className="transition-colors hover:bg-muted/30">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8 shrink-0">
                              <AvatarFallback
                                className={`${getAvatarColor(p.name)} text-xs font-semibold text-white`}
                              >
                                {getInitials(p.name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-foreground">{p.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.position}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.department ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.contactInfo ?? "—"}</TableCell>
                        <TableCell className="text-center">
                          {itemCount > 0 ? (
                            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                              {itemCount}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground/60">0</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {activeCount > 0 ? (
                            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                              {activeCount}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground/60">0</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Link href={`/accountable-persons/${p.id}`}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-[#005cb9]"
                                title="View details"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            {canManagePeople ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-amber-600"
                                  onClick={() => openEdit(p)}
                                  title="Edit"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-red-600"
                                  onClick={() => setDeletePerson(p)}
                                  title="Delete"
                                  disabled={itemCount > 0 || activeCount > 0}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex flex-col items-center gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-between">
              <span>
                Showing {(page - 1) * perPage + 1}–
                {Math.min(page * perPage, filtered.length)} of {filtered.length} persons
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => startFilterTransition(() => setPage((p) => p - 1))}>
                  Previous
                </Button>
                <div className="hidden sm:flex sm:gap-1">
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                    const pageNum = i + 1
                    return (
                      <Button
                        key={pageNum}
                        variant={page === pageNum ? "default" : "outline"}
                        size="sm"
                        onClick={() => startFilterTransition(() => setPage(pageNum))}
                      >
                        {pageNum}
                      </Button>
                    )
                  })}
                </div>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => startFilterTransition(() => setPage((p) => p + 1))}>
                  Next
                </Button>
              </div>
            </div>
          )}
          </FilterTransitionSurface>
        </CardContent>
      </Card>

      {/* Add Dialog */}
      {canManagePeople ? (
        <Dialog open={addOpen} onOpenChange={(o) => { if (!o) resetForm(); setAddOpen(o) }}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Accountable Person</DialogTitle>
              <DialogDescription>
                Add a person who can be assigned as a permanent item custodian or deployment recipient.
              </DialogDescription>
            </DialogHeader>
            {personFormFields}
            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setAddOpen(false); resetForm() }}>
                Cancel
              </Button>
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
                onClick={() => void handleAdd()}
                disabled={isSaving || !isPersonFormComplete}
              >
                {isSaving ? "Saving…" : "Add Person"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {/* Edit Dialog */}
      {canManagePeople ? (
        <Dialog open={!!editPerson} onOpenChange={(o) => { if (!o) { setEditPerson(null); resetForm() } }}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Person</DialogTitle>
              <DialogDescription>Update this person&apos;s details.</DialogDescription>
            </DialogHeader>
            {personFormFields}
            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setEditPerson(null); resetForm() }}>
                Cancel
              </Button>
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto"
                onClick={() => void handleEdit()}
                disabled={isSaving || !isPersonFormComplete}
              >
                {isSaving ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {/* Delete Dialog */}
      {canManagePeople ? (
        <Dialog open={!!deletePerson} onOpenChange={(o) => { if (!o) setDeletePerson(null) }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Remove Person</DialogTitle>
              <DialogDescription>
                Are you sure you want to remove <strong>{deletePerson?.name}</strong>?
                {((deletePerson?._count?.itemsHeld ?? 0) > 0 || (deletePerson?._count?.activeDeployments ?? 0) > 0) ? (
                  <span className="mt-2 block rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    This person still has{" "}
                    {(deletePerson?._count?.itemsHeld ?? 0) > 0 && `${deletePerson?._count?.itemsHeld} item(s) under custody`}
                    {(deletePerson?._count?.itemsHeld ?? 0) > 0 && (deletePerson?._count?.activeDeployments ?? 0) > 0 && " and "}
                    {(deletePerson?._count?.activeDeployments ?? 0) > 0 && `${deletePerson?._count?.activeDeployments} active deployment(s)`}.
                    Reassign them before deleting.
                  </span>
                ) : (
                  <span className="mt-1 block text-sm">This action cannot be undone.</span>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeletePerson(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={
                  isDeleting ||
                  (deletePerson?._count?.itemsHeld ?? 0) > 0 ||
                  (deletePerson?._count?.activeDeployments ?? 0) > 0
                }
              >
                {isDeleting ? "Removing…" : "Remove"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}
