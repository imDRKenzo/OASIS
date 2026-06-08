"use client"

import { useState, useMemo, useTransition } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Shield, Plus, Search, Pencil, UserX, UserCheck, WifiOff } from "lucide-react"
import { formatPH as format } from "@/lib/date"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"
import { apiBaseUrl, usersApi } from "@/lib/api-client"
import { parsePublicUser } from "@/lib/api-mappers"
import { User } from "@/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useAuth } from "@/hooks/use-auth"
import { FilterTransitionSurface } from "@/components/filter-transition"

type PublicUser = Omit<User, "password">

/** Sentinel so Role Select stays controlled when no role is chosen (avoid undefined ↔ value switch). */
const USER_ROLE_EMPTY_VALUE = "__none__"

function getInitials(name: string) {
  return name
    .split(" ")
    .filter((p) => p.length > 1)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default function UserManagementPage() {
  const { user } = useAuth()
  const [isFilterPending, startFilterTransition] = useTransition()
  const canManageUsers = user?.role === "ADMIN"
  const queryClient = useQueryClient()

  const { data: usersList = [], isError, isLoading: usersLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await usersApi.list()).map(parsePublicUser),
  })
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const perPage = 10
  const [addOpen, setAddOpen] = useState(false)
  const [editUser, setEditUser] = useState<PublicUser | null>(null)
  const debouncedSearch = useDebouncedValue(search, 300)

  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    role: "" as "ADMIN" | "STAFF" | "VIEWER" | "",
    office: "",
    dateEmployed: "",
    dateResigned: "",
    isActive: true,
  })

  const resetForm = () =>
    setForm({
      name: "",
      username: "",
      password: "",
      role: "",
      office: "",
      dateEmployed: "",
      dateResigned: "",
      isActive: true,
    })

  const filtered = useMemo(() => {
    if (!debouncedSearch) return usersList
    const s = debouncedSearch.toLowerCase()
    return usersList.filter(
      (u) =>
        u.name.toLowerCase().includes(s) ||
        u.username.toLowerCase().includes(s) ||
        u.office.toLowerCase().includes(s)
    )
  }, [usersList, debouncedSearch])

  const activeAdminCount = useMemo(
    () => usersList.filter((u) => u.role === "ADMIN" && u.isActive).length,
    [usersList]
  )

  const isOnlyActiveAdmin = (u: PublicUser) =>
    u.role === "ADMIN" && u.isActive && activeAdminCount <= 1

  const totalPages = Math.ceil(filtered.length / perPage)
  const paginated = filtered.slice((page - 1) * perPage, page * perPage)

  const handleAdd = async () => {
    if (!canManageUsers) {
      toast.error("Only administrators can manage users")
      return
    }
    if (!form.name || !form.username || !form.password || !form.role) {
      toast.error("Please fill in all required fields")
      return
    }
    if (usersList.some((u) => u.username === form.username)) {
      toast.error("Username already exists")
      return
    }
    try {
      await usersApi.create({
        name: form.name,
        username: form.username,
        password: form.password,
        role: form.role,
        office: form.office || "DICT Nueva Vizcaya",
        dateEmployed: (form.dateEmployed
          ? new Date(form.dateEmployed)
          : new Date()
        ).toISOString(),
        dateResigned: null,
        isActive: true,
      })
      await queryClient.invalidateQueries({ queryKey: ["users"] })
      setAddOpen(false)
      resetForm()
      toast.success("User added successfully")
    } catch {
      toast.error("Failed to create user")
    }
  }

  const handleEdit = async () => {
    if (!canManageUsers) {
      toast.error("Only administrators can manage users")
      return
    }
    if (!editUser) return
    if (!form.name || !form.username || !form.role) {
      toast.error("Please fill in all required fields")
      return
    }
    if (
      editUser.role === "ADMIN" &&
      editUser.isActive &&
      !form.isActive &&
      activeAdminCount <= 1
    ) {
      toast.error("Cannot deactivate the last active admin account")
      return
    }
    try {
      const body: Record<string, unknown> = {
        name: form.name,
        username: form.username,
        role: form.role,
        office: form.office,
        dateEmployed: new Date(
          form.dateEmployed || editUser.dateEmployed
        ).toISOString(),
        dateResigned: form.dateResigned
          ? new Date(form.dateResigned).toISOString()
          : null,
        isActive: form.isActive,
      }
      if (form.password.trim()) body.password = form.password
      await usersApi.update(editUser.id, body)
      await queryClient.invalidateQueries({ queryKey: ["users"] })
      setEditUser(null)
      resetForm()
      toast.success("User updated successfully")
    } catch {
      toast.error("Failed to update user")
    }
  }

  const handleToggleActive = async (u: PublicUser) => {
    if (!canManageUsers) {
      toast.error("Only administrators can manage users")
      return
    }
    if (u.isActive && isOnlyActiveAdmin(u)) {
      toast.error("Cannot deactivate the last active admin account")
      return
    }
    try {
      await usersApi.update(u.id, {
        isActive: !u.isActive,
        dateResigned: u.isActive ? new Date().toISOString() : null,
      })
      await queryClient.invalidateQueries({ queryKey: ["users"] })
      toast.success(u.isActive ? "User deactivated" : "User activated")
    } catch {
      toast.error("Failed to update status")
    }
  }

  const openEdit = (user: PublicUser) => {
    setForm({
      name: user.name,
      username: user.username,
      password: "",
      role: user.role,
      office: user.office,
      dateEmployed: format(user.dateEmployed, "yyyy-MM-dd"),
      dateResigned: user.dateResigned ? format(user.dateResigned, "yyyy-MM-dd") : "",
      isActive: user.isActive,
    })
    setEditUser(user)
  }

  const isEditingOnlyActiveAdmin =
    !!editUser && editUser.isActive && isOnlyActiveAdmin(editUser)

  if (usersLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-96" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <Skeleton className="h-10 w-full sm:max-w-md" />
            <div className="space-y-2 rounded-xl border border-border/80 p-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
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
        <Callout variant="destructive" icon={WifiOff} title="Could not load users">
          Ensure the API is running and you are signed in (admin may be required).
        </Callout>
      ) : null}
      {!canManageUsers ? (
        <Callout title="Read-Only Access" className="border-[#bfdbfe] bg-[#eaf2ff] text-[#1e3a8a]">
          You can view user records, but only ADMIN accounts can add, edit, activate, or deactivate users.
        </Callout>
      ) : null}
      <PageToolbar description="Add users and set Admin, Staff, or Viewer roles.">
        {canManageUsers ? (
          <Button
            onClick={() => {
              resetForm()
              setAddOpen(true)
            }}
            className="w-full sm:w-auto"
          >
            <Plus className="mr-2 h-4 w-4" /> Add User
          </Button>
        ) : null}
      </PageToolbar>

      <Card className="rounded-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <div className="mb-4">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by name, username, or office..."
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
          </div>

          <FilterTransitionSurface active={isFilterPending}>
          <div className="overflow-x-auto rounded-lg border">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Office</TableHead>
                  <TableHead>Date Employed</TableHead>
                  <TableHead>Date Resigned</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-slate-500">
                      <Shield className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((user) => (
                    <TableRow key={user.id} className="transition-colors hover:bg-slate-50">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            {user.avatarPath ? (
                              <AvatarImage
                                src={`${apiBaseUrl}${user.avatarPath.startsWith("/") ? "" : "/"}${user.avatarPath}`}
                                alt={`${user.name} avatar`}
                              />
                            ) : null}
                            <AvatarFallback className="bg-[#dce9ff] text-xs font-medium text-[#004a97]">
                              {getInitials(user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{user.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">{user.username}</TableCell>
                      <TableCell>
                        <StatusBadge status={user.role} />
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">{user.office}</TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {format(user.dateEmployed, "MMM dd, yyyy")}
                      </TableCell>
                      <TableCell>
                        {user.dateResigned ? (
                          <span className="text-sm text-slate-600">
                            {format(user.dateResigned, "MMM dd, yyyy")}
                          </span>
                        ) : (
                          <Badge
                            variant="outline"
                            className="rounded-full border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                          >
                            Active
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={user.isActive ? "ACTIVE" : "INACTIVE"} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          {canManageUsers ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-slate-500 hover:text-amber-600"
                                onClick={() => openEdit(user)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className={`h-8 w-8 ${user.isActive ? "text-slate-500 hover:text-red-600" : "text-slate-500 hover:text-emerald-600"}`}
                                onClick={() => handleToggleActive(user)}
                                disabled={user.isActive && isOnlyActiveAdmin(user)}
                                title={
                                  user.isActive && isOnlyActiveAdmin(user)
                                    ? "At least one admin must remain active"
                                    : undefined
                                }
                              >
                                {user.isActive ? (
                                  <UserX className="h-4 w-4" />
                                ) : (
                                  <UserCheck className="h-4 w-4" />
                                )}
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-col items-center gap-3 text-sm text-slate-500 sm:flex-row sm:justify-between">
              <span>
                Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, filtered.length)} of{" "}
                {filtered.length} users
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => startFilterTransition(() => setPage((p) => p - 1))}
                >
                  Previous
                </Button>
                <div className="hidden gap-2 sm:flex">
                  {Array.from({ length: totalPages }, (_, i) => (
                    <Button
                      key={i}
                      variant={page === i + 1 ? "default" : "outline"}
                      size="sm"
                      className={page === i + 1 ? "bg-[#005cb9] hover:bg-[#004a97]" : ""}
                      onClick={() => startFilterTransition(() => setPage(i + 1))}
                    >
                      {i + 1}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => startFilterTransition(() => setPage((p) => p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
          </FilterTransitionSurface>
        </CardContent>
      </Card>

      {canManageUsers ? <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Create a new system user account. Fields marked with * are required.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Identity</p>
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name"
                  className="bg-white"
                />
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Credentials</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Username *</Label>
                  <Input
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="Username"
                    className="bg-white"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Password *</Label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Password"
                    className="bg-white"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Role &amp; office</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Role *</Label>
                  <Select
                    value={form.role === "" ? USER_ROLE_EMPTY_VALUE : form.role}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        role:
                          v === USER_ROLE_EMPTY_VALUE ? "" : (v as "ADMIN" | "STAFF" | "VIEWER"),
                      })
                    }
                  >
                    <SelectTrigger className="h-11 w-full min-w-0 rounded-xl bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={USER_ROLE_EMPTY_VALUE} className="text-muted-foreground">
                        Pick a role
                      </SelectItem>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="STAFF">Staff</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Office</Label>
                  <Input
                    value={form.office}
                    onChange={(e) => setForm({ ...form, office: e.target.value })}
                    placeholder="e.g., DICT Nueva Vizcaya"
                    className="bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Employment</p>
              <div className="space-y-2">
                <Label>Date employed</Label>
                <Input
                  type="date"
                  value={form.dateEmployed}
                  onChange={(e) => setForm({ ...form, dateEmployed: e.target.value })}
                  className="bg-white"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setAddOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto" onClick={handleAdd}>
              Add User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      {canManageUsers ? <Dialog open={!!editUser} onOpenChange={(open) => { if (!open) setEditUser(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user account details. Fields marked with * are required.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Identity</p>
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name"
                  className="bg-white"
                />
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Credentials</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Username *</Label>
                  <Input
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="Username"
                    className="bg-white"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Leave blank to keep current"
                    className="bg-white"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Role &amp; office</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Role *</Label>
                  <Select
                    value={form.role === "" ? USER_ROLE_EMPTY_VALUE : form.role}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        role:
                          v === USER_ROLE_EMPTY_VALUE ? "" : (v as "ADMIN" | "STAFF" | "VIEWER"),
                      })
                    }
                  >
                    <SelectTrigger className="h-11 w-full min-w-0 rounded-xl bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={USER_ROLE_EMPTY_VALUE} className="text-muted-foreground">
                        Pick a role
                      </SelectItem>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="STAFF">Staff</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Office</Label>
                  <Input
                    value={form.office}
                    onChange={(e) => setForm({ ...form, office: e.target.value })}
                    placeholder="e.g., DICT Nueva Vizcaya"
                    className="bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Employment</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Date employed</Label>
                  <Input
                    type="date"
                    value={form.dateEmployed}
                    onChange={(e) => setForm({ ...form, dateEmployed: e.target.value })}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Date resigned</Label>
                  <Input
                    type="date"
                    value={form.dateResigned}
                    onChange={(e) => setForm({ ...form, dateResigned: e.target.value })}
                    className="bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-slate-50/40 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Account status</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">Active membership</p>
                  <p className="text-xs text-slate-500">
                    {form.isActive ? "This user account is currently active." : "This user account is currently inactive."}
                  </p>
                </div>
                <Button
                  variant={form.isActive ? "destructive" : "default"}
                  size="sm"
                  className={`shrink-0 ${!form.isActive ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                  onClick={() => setForm({ ...form, isActive: !form.isActive })}
                  disabled={isEditingOnlyActiveAdmin && form.isActive}
                  title={
                    isEditingOnlyActiveAdmin && form.isActive
                      ? "At least one admin must remain active"
                      : undefined
                  }
                >
                  {form.isActive ? (
                    <>
                      <UserX className="mr-1.5 h-3.5 w-3.5" /> Deactivate
                    </>
                  ) : (
                    <>
                      <UserCheck className="mr-1.5 h-3.5 w-3.5" /> Activate
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setEditUser(null)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto" onClick={handleEdit}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}
    </div>
  )
}
