"use client"

import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Info, BookOpen } from "lucide-react"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { buttonVariants } from "@/components/ui/button"

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <PageToolbar description="Product, organization, and technical overview." />

      <Callout icon={Info} title="About" className="border-border/80 bg-muted/20 text-foreground">
        <strong className="font-semibold text-foreground">DICT OASIS</strong>{" "}
        <span className="text-muted-foreground">
          (Office Asset Services Inventory System)
        </span>{" "}
        is the web application for the Department of Information and Communications Technology — Nueva Vizcaya Provincial
        Office to track ICT and other inventory, office supplies, custody (accountable persons), and equipment movements
        (deployments: borrow, transfer, donate, return, overdue). It includes photo documentation, on-screen reports,
        in-app notifications, role-based access, and an audit log for administrators.
      </Callout>

      <Card className="rounded-2xl border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">What the system does today</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <span className="font-medium text-foreground">Inventory</span> — Classified items, statuses, pagination,
              photos, accountability transfer, deploy/borrow flows, and (Admin) discard/restore with a discarded-items view.
            </li>
            <li>
              <span className="font-medium text-foreground">Supplies</span> — Separate list for the Supplies classification
              with quantity adjustments and low-stock-related notifications.
            </li>
            <li>
              <span className="font-medium text-foreground">Deployment history</span> — Full issuance lifecycle, expected
              return for borrows only, return workflow with photos, deployment-level photo galleries, filters including due-soon for borrows.
            </li>
            <li>
              <span className="font-medium text-foreground">Dashboard</span> — Summary metrics, open borrow/transfer panel,
              recent items and recent deployment activity.
            </li>
            <li>
              <span className="font-medium text-foreground">Reports</span> — Three on-screen report types with filters and
              interactive summary tiles (no downloadable export in-app).
            </li>
            <li>
              <span className="font-medium text-foreground">Users &amp; audit</span> — Admin user management (including
              avatars), session-backed sign-in, and admin-only audit log (Philippine time).
            </li>
            <li>
              <span className="font-medium text-foreground">Profile</span> — Password, profile photo (crop/upload), and
              active sessions for the signed-in user.
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">System information</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border/80 text-sm">
            <div className="flex flex-col gap-1 py-3 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <dt className="shrink-0 font-medium text-foreground">Product</dt>
              <dd className="text-muted-foreground sm:text-end">DICT OASIS</dd>
            </div>
            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <dt className="shrink-0 font-medium text-foreground">Full title</dt>
              <dd className="text-muted-foreground sm:text-end">
                Office Asset Services Inventory System — DICT Nueva Vizcaya Provincial Office
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <dt className="shrink-0 font-medium text-foreground">Organization</dt>
              <dd className="text-muted-foreground sm:text-end">
                DICT Nueva Vizcaya Provincial Office (NVPO)
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Documentation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            For how roles work, where to find features, and step-by-step guidance, open the in-app{" "}
            <span className="font-medium text-foreground">Help / Guide</span>.
          </p>
          <Link
            href="/help"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "inline-flex gap-2 rounded-xl no-underline"
            )}
          >
            <BookOpen className="h-4 w-4" />
            Open Help / Guide
          </Link>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Technical notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div className="space-y-1.5">
            <p className="font-medium text-foreground">Frontend</p>
            <p>
              <span className="font-medium text-foreground">Next.js</span> (App Router),{" "}
              <span className="font-medium text-foreground">React</span>,{" "}
              <span className="font-medium text-foreground">TypeScript</span>,{" "}
              <span className="font-medium text-foreground">Tailwind CSS</span>,{" "}
              <span className="font-medium text-foreground">TanStack Query</span> for server state,{" "}
              <span className="font-medium text-foreground">Axios</span> for HTTP. UI uses accessible primitives (e.g. Base UI patterns) with app-specific styling; charts with{" "}
              <span className="font-medium text-foreground">Recharts</span>; dates with{" "}
              <span className="font-medium text-foreground">date-fns</span> and Philippine (<span className="font-medium text-foreground">Asia/Manila</span>) formatting where noted.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-foreground">Backend</p>
            <p>
              <span className="font-medium text-foreground">NestJS</span> on{" "}
              <span className="font-medium text-foreground">Node.js</span>,{" "}
              <span className="font-medium text-foreground">TypeScript</span>,{" "}
              <span className="font-medium text-foreground">Prisma</span> ORM,{" "}
              <span className="font-medium text-foreground">Zod</span> validation on key routes,{" "}
              <span className="font-medium text-foreground">Pino</span> logging, cookie-based sessions,{" "}
              <span className="font-medium text-foreground">bcrypt</span> password hashing, login rate limiting, and multipart uploads for photos and avatars (stored under configurable upload directories).
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-foreground">Database</p>
            <p>
              <span className="font-medium text-foreground">PostgreSQL</span> via Prisma migrations and Prisma Client.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
