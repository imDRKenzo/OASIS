"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Callout } from "@/components/ui/callout"
import { PageToolbar } from "@/components/ui/page-toolbar"
import { HelpCircle } from "lucide-react"

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <PageToolbar description="How to use the app: roles, main screens, and common tasks." />

      <Callout
        icon={HelpCircle}
        title="Help / Guide"
        className="border-border/80 bg-muted/20 text-foreground"
      >
        This guide matches the live app: role-based access, inventory (with classifications and photos), supplies,
        deployment history (borrow, transfer, donate, return, overdue), accountable persons, on-screen reports,
        in-app notifications, and an admin audit log. Dates in the audit log use Philippine time.
      </Callout>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Roles &amp; access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p className="text-foreground font-medium">Viewer</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>View the dashboard, inventory (including item detail), supplies, deployment history and detail pages, accountable persons, and reports.</li>
              <li>Cannot create or edit data, discard items, manage users, or open the audit log.</li>
            </ul>
            <p className="text-foreground font-medium">Staff</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Full day-to-day operations: add and edit inventory items, upload photos, transfer accountability, deploy
                and borrow items, work with supplies quantities, record deployment returns, maintain accountable persons,
                and run reports.
              </li>
              <li>Cannot discard or restore inventory items, manage user accounts, or view the audit log (those are admin-only).</li>
            </ul>
            <p className="text-foreground font-medium">Admin</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Everything Staff can do, plus user accounts (create, edit, activate/deactivate), audit log access, and discarding / restoring inventory items when the system allows it.</li>
              <li>Keep at least one active Admin in the system.</li>
            </ul>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              The <span className="font-medium text-foreground">Dashboard</span> summarizes totals (items, serviceable,
              deployed, unserviceable/on hold), stock by classification, recently added items, open borrow/transfer
              deployments, and a short recent-activity table.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                The <strong className="font-medium text-foreground">Borrowed or transferred out</strong> panel lists
                open deployments (not yet returned). <strong className="font-medium text-foreground">Expected return</strong>{" "}
                appears only for <span className="font-medium text-foreground">borrowed</span> rows that have a due date.
                Transfers do not use an expected return date; overdue status is based on past due dates for borrows only.
              </li>
              <li>
                The <span className="font-medium text-foreground">Deployed</span> tile subtitle counts those same open
                borrow or transfer deployments.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Inventory (equipment &amp; assets)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Inventory</span> is the register for ICT equipment, furniture,
              fixtures, and other non-supply classifications. The list is <strong className="font-medium text-foreground">paginated</strong>; search, filter, and sort apply to the current page. Open a row for the full item profile.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <span className="font-medium text-foreground">Add New Item</span> (Staff/Admin): complete details,
                identification and quantity, dates and location, at least one{" "}
                <strong className="font-medium text-foreground">documentation photo</strong>, and an{" "}
                <strong className="font-medium text-foreground">accountable person</strong>. New items start as Serviceable unless you change status later.
              </li>
              <li>
                <span className="font-medium text-foreground">Item detail</span>: photos are grouped on the page (item vs
                deployment-linked, etc.); transfer <strong className="font-medium text-foreground">accountability</strong>;
                deploy or use <strong className="font-medium text-foreground">Borrow</strong> when the item is serviceable
                and available; add more documentation photos when needed.
              </li>
              <li>
                <strong className="font-medium text-foreground">Admin</strong> can <strong className="font-medium text-foreground">discard</strong> items from the active list (they appear under the <strong className="font-medium text-foreground">Discarded</strong> tab) and <strong className="font-medium text-foreground">restore</strong> them from that tab. Discarded items cannot receive new photos or deployments until restored. You cannot discard while the item still has an open deployment.
              </li>
              <li>
                Returns for borrowed or transferred deployments are recorded from{" "}
                <strong className="font-medium text-foreground">Deployment history</strong> or the deployment detail page
                (date, remarks, return photos). Donated deployments are not closed with a return in this workflow.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Supplies</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Supplies</span> lists consumables under the Supplies
              classification (separate from equipment). Search the list and adjust on-hand quantity with +/− (Staff/Admin).
              Very low on-hand counts can surface as <strong className="font-medium text-foreground">notifications</strong> in the bell.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Deployment history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Deployment history</span> lists every issuance: borrow,
              transfer, donation, return, overdue, and so on. Use the filters, search, and column headers to narrow
              the list; open the eye on a row for the full record.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="font-medium text-foreground">Borrowed</strong>: expected return is required when
                creating the deployment. Past-due open borrows can show as <strong className="font-medium text-foreground">OVERDUE</strong> and trigger notifications. Use the optional <strong className="font-medium text-foreground">due soon</strong> filter (same window as the digest in the bell) to focus on borrows due within the next several days.
              </li>
              <li>
                <strong className="font-medium text-foreground">Transferred</strong>: records a change of custody. There
                is no expected return date; you can still <strong className="font-medium text-foreground">Mark as Returned</strong>{" "}
                when the item is back.
              </li>
              <li>
                <strong className="font-medium text-foreground">Donated</strong>: recorded as issued to a recipient; the
                app does not offer a return action for donated deployments.
              </li>
              <li>
                Deployment and return documentation photos are managed on the deployment detail page (grouped by
                type), alongside inventory-level photos on the item record.
              </li>
              <li>
                To start a deployment from stock, use{" "}
                <strong className="font-medium text-foreground">Deploy this Item</strong> on an item detail page (when
                allowed), or <strong className="font-medium text-foreground">New Deployment</strong> from the{" "}
                <span className="font-medium text-foreground">Inventory</span> list (select an item in the dialog).
              </li>
              <li>
                <strong className="font-medium text-foreground">Mark as Returned</strong> (borrow or transfer) requires
                a return date, remarks, and at least one return photo documenting condition — submit only when complete.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Accountable persons</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Maintain the directory of people who may hold custody or receive deployments.{" "}
              <span className="font-medium text-foreground">Add Person</span> requires name, position,
              department, and contact info.
            </p>
            <p>
              Each person&apos;s detail page summarizes profile data plus{" "}
              <strong className="font-medium text-foreground">active</strong> and{" "}
              <strong className="font-medium text-foreground">past</strong> deployments linked to them.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Choose a report type — <strong className="font-medium text-foreground">inventory summary</strong>,{" "}
              <strong className="font-medium text-foreground">deployment history</strong>, or{" "}
              <strong className="font-medium text-foreground">items by accountable person</strong> — set filters (e.g.
              classification, status, dates), then <strong className="font-medium text-foreground">Generate Report</strong>.
              Results are shown in the app (no file export). Summary tiles at the top open a breakdown dialog when clicked.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Audit log</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              The <span className="font-medium text-foreground">Audit Log</span> records important actions for
              traceability. Only <strong className="font-medium text-foreground">Admin</strong> can open it. Timestamps use{" "}
              <strong className="font-medium text-foreground">Philippine time</strong>. Default view is all time; narrow by
              date range and action type, apply filters, then use <strong className="font-medium text-foreground">Load more</strong> for older rows.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">User management (Admin)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Admins create and maintain accounts: name, username, password, role (Admin / Staff / Viewer), office,
              employment dates, active flag, and optional profile photo. Only admins use this screen.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Notifications &amp; profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Notifications use the <strong className="font-medium text-foreground">bell</strong> in the top bar (there is no separate Alerts page in the menu).
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="font-medium text-foreground">Overdue</strong> — open borrows past their expected return (links to the deployment).
              </li>
              <li>
                <strong className="font-medium text-foreground">Due soon</strong> — digest of borrows due within the next week (matches the deployment-history filter).
              </li>
              <li>
                <strong className="font-medium text-foreground">Low supplies</strong> — Supplies items at or below the configured low-stock threshold.
              </li>
            </ul>
            <p>
              Open your avatar menu for <span className="font-medium text-foreground">Profile</span>: update password,
              change photo (crop and upload), review active sign-in sessions, or sign out. Broader product and stack notes are under{" "}
              <span className="font-medium text-foreground">About</span>.
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Support</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <ul className="list-disc space-y-1 pl-5">
              <li>For login or role issues, contact your system administrator.</li>
              <li>For data corrections on equipment or deployments, coordinate with inventory custodians.</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
