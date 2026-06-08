"use client"

import type { ReactNode } from "react"
import type { Classification, AccountablePerson } from "@/types"
import type { ItemWithClassification, DeploymentWithRelations } from "@/lib/api-mappers"
import { formatPH as format } from "@/lib/date"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/status-badge"

export type InventoryStatDetail =
  | "total-units"
  | "total-value"
  | "serviceable"
  | "deployed"
  | "attention"
  | "classifications"

export type DeploymentStatDetail = "total" | "active" | "returned" | "overdue"

export type PersonStatDetail = "persons" | "entries" | "units" | "value"

export type StatDetailState =
  | { report: "inventory-summary"; key: InventoryStatDetail }
  | { report: "deployment-history"; key: DeploymentStatDetail }
  | { report: "items-by-person"; key: PersonStatDetail }

type InventorySummaryRow = {
  classification: string
  total: number
  totalValue: number
  serviceable: number
  unserviceable: number
  deployed: number
  onHold: number
}

type GrandTotals = {
  total: number
  totalValue: number
  serviceable: number
  unserviceable: number
  deployed: number
  onHold: number
}

type PersonGroup = {
  person: { id: string; name: string; position: string; department: string | null }
  items: ItemWithClassification[]
}

const INVENTORY_DETAIL_TITLE: Record<InventoryStatDetail, string> = {
  "total-units": "Total units",
  "total-value": "Total inventory value",
  serviceable: "Serviceable breakdown",
  deployed: "Deployed breakdown",
  attention: "Needs attention breakdown",
  classifications: "Classifications overview",
}

const DEPLOYMENT_DETAIL_TITLE: Record<DeploymentStatDetail, string> = {
  total: "Deployment records overview",
  active: "Active deployments",
  returned: "Returned deployments",
  overdue: "Overdue deployments",
}

const PERSON_DETAIL_TITLE: Record<PersonStatDetail, string> = {
  persons: "Accountable persons overview",
  entries: "Item entries overview",
  units: "Total units by person",
  value: "Total value by person",
}

const STATUS_LABELS: Record<string, string> = {
  BORROWED: "Borrowed",
  DONATED: "Donated",
  TRANSFERRED: "Transferred",
  RETURNED: "Returned",
  OVERDUE: "Overdue",
  SERVICEABLE: "Serviceable",
  UNSERVICEABLE: "Unserviceable",
  DEPLOYED: "Deployed",
  ON_HOLD: "On Hold",
}

function itemClassificationName(
  item: ItemWithClassification,
  classifications: Classification[]
) {
  return (
    item.classification?.name ??
    classifications.find((c) => c.id === item.classificationId)?.name ??
    "—"
  )
}

function dialogTitle(detail: StatDetailState): string {
  if (detail.report === "inventory-summary") return INVENTORY_DETAIL_TITLE[detail.key]
  if (detail.report === "deployment-history") return DEPLOYMENT_DETAIL_TITLE[detail.key]
  return PERSON_DETAIL_TITLE[detail.key]
}

export type ReportsStatDetailData = {
  classifications: Classification[]
  inventorySummary: InventorySummaryRow[]
  grandTotals: GrandTotals
  filteredItems: ItemWithClassification[]
  filteredDeployments: DeploymentWithRelations[]
  deploymentCountsByStatus: Record<string, number>
  deploymentsActiveList: DeploymentWithRelations[]
  deploymentsReturnedList: DeploymentWithRelations[]
  deploymentsOverdueList: DeploymentWithRelations[]
  itemsServiceable: ItemWithClassification[]
  itemsDeployed: ItemWithClassification[]
  itemsUnserviceable: ItemWithClassification[]
  itemsOnHold: ItemWithClassification[]
  itemsByPerson: PersonGroup[]
  itemsLookup: ItemWithClassification[]
  accountablePersons: AccountablePerson[]
}

/** Vertical bounds only; horizontal scroll comes from `Table`’s inner container. */
function ScrollTable({ children }: { children: ReactNode }) {
  return (
    <div className="max-h-[min(55vh,28rem)] min-w-0 max-w-full overflow-y-auto rounded-lg border">
      {children}
    </div>
  )
}

function DetailBody({
  detail,
  data,
}: {
  detail: StatDetailState
  data: ReportsStatDetailData
}): ReactNode {
  const {
    classifications,
    inventorySummary,
    grandTotals,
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
    itemsLookup,
    accountablePersons,
  } = data

  if (detail.report === "inventory-summary") {
    switch (detail.key) {
      case "total-units":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Sum of inventory quantities across all classification rows in this report.
            </p>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventorySummary.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-muted-foreground">
                        No data for current filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                      {inventorySummary.map((row) => (
                        <TableRow key={row.classification}>
                          <TableCell className="font-medium">{row.classification}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.total}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t-2 bg-muted/40 font-semibold">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right tabular-nums">{grandTotals.total}</TableCell>
                      </TableRow>
                    </>
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )

      case "total-value":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Sum of line values (unit value × quantity) by classification.
            </p>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-right">Value (PHP)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventorySummary.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-muted-foreground">
                        No data for current filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                      {inventorySummary.map((row) => (
                        <TableRow key={row.classification}>
                          <TableCell className="font-medium">{row.classification}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            ₱{row.totalValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t-2 bg-muted/40 font-semibold">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right tabular-nums">
                          ₱{grandTotals.totalValue.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    </>
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )

      case "serviceable": {
        const qty = itemsServiceable.reduce((s, i) => s + i.quantity, 0)
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{qty}</span> units across{" "}
              <span className="font-semibold text-foreground">{itemsServiceable.length}</span> inventory{" "}
              {itemsServiceable.length === 1 ? "line" : "lines"} with status{" "}
              <strong>Serviceable</strong>.
            </p>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Description</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itemsServiceable.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No serviceable rows match the filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsServiceable.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-[240px] truncate text-sm font-medium">
                          {item.description}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {itemClassificationName(item, classifications)}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{item.quantity}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )
      }

      case "deployed": {
        const qty = itemsDeployed.reduce((s, i) => s + i.quantity, 0)
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{qty}</span> units across{" "}
              <span className="font-semibold text-foreground">{itemsDeployed.length}</span> inventory{" "}
              {itemsDeployed.length === 1 ? "line" : "lines"} with status <strong>Deployed</strong>.
            </p>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Description</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itemsDeployed.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No deployed rows match the filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsDeployed.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-[240px] truncate text-sm font-medium">
                          {item.description}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {itemClassificationName(item, classifications)}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{item.quantity}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )
      }

      case "attention": {
        const uQty = itemsUnserviceable.reduce((s, i) => s + i.quantity, 0)
        const hQty = itemsOnHold.reduce((s, i) => s + i.quantity, 0)
        const combined = [...itemsUnserviceable, ...itemsOnHold]
        return (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-red-200/80 bg-red-50/80 px-3 py-2 text-sm">
                <p className="text-xs font-semibold uppercase text-red-900/80">Unserviceable</p>
                <p className="text-lg font-bold tabular-nums text-red-700">{uQty} units</p>
                <p className="text-xs text-red-800/70">{itemsUnserviceable.length} inventory lines</p>
              </div>
              <div className="rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-sm">
                <p className="text-xs font-semibold uppercase text-amber-900/80">On hold</p>
                <p className="text-lg font-bold tabular-nums text-amber-800">{hQty} units</p>
                <p className="text-xs text-amber-900/70">{itemsOnHold.length} inventory lines</p>
              </div>
            </div>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Description</TableHead>
                    <TableHead className="w-[110px]">Status</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {combined.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No unserviceable or on-hold rows for these filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    combined.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-[220px] truncate text-sm font-medium">
                          {item.description}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{item.quantity}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )
      }

      case "classifications":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Distinct classifications present in the filtered inventory, with share of total units.
            </p>
            <ScrollTable>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventorySummary.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No classifications in view
                      </TableCell>
                    </TableRow>
                  ) : (
                    inventorySummary.map((row) => (
                      <TableRow key={row.classification}>
                        <TableCell className="font-medium">{row.classification}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.total}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {grandTotals.total > 0
                            ? `${Math.round((row.total / grandTotals.total) * 100)}%`
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollTable>
          </div>
        )

      default:
        return null
    }
  }

  if (detail.report === "deployment-history") {
    const deploymentRows = (list: DeploymentWithRelations[]) => (
      <ScrollTable>
        <Table className="min-w-[620px]">
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Item</TableHead>
              <TableHead>Deployed to</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="whitespace-nowrap">Issued</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No records
                </TableCell>
              </TableRow>
            ) : (
              list.map((dep) => {
                const item = dep.item ?? itemsLookup.find((i) => i.id === dep.itemId)
                const person =
                  dep.accountablePerson ??
                  accountablePersons.find((p) => p.id === dep.accountablePersonId)
                return (
                  <TableRow key={dep.id}>
                    <TableCell className="max-w-[180px] truncate text-sm font-medium">
                      {item?.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm">{person?.name ?? dep.issuedTo}</TableCell>
                    <TableCell className="max-w-[140px] truncate text-sm text-muted-foreground">
                      {dep.deploymentLocation}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {format(dep.deploymentDate, "MMM dd, yyyy")}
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
      </ScrollTable>
    )

    switch (detail.key) {
      case "total": {
        const statuses = Object.keys(deploymentCountsByStatus).sort()
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Count of deployment records in this report, grouped by status.
            </p>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Records</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDeployments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-muted-foreground">
                        No deployment records for current filters
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                      {statuses.map((st) => (
                        <TableRow key={st}>
                          <TableCell className="font-medium">
                            {STATUS_LABELS[st] ?? st}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {deploymentCountsByStatus[st]}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t-2 bg-muted/40 font-semibold">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {filteredDeployments.length}
                        </TableCell>
                      </TableRow>
                    </>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )
      }
      case "active":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Deployments that are not returned ({deploymentsActiveList.length} records).
            </p>
            {deploymentRows(deploymentsActiveList)}
          </div>
        )
      case "returned":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Deployments marked returned ({deploymentsReturnedList.length} records).
            </p>
            {deploymentRows(deploymentsReturnedList)}
          </div>
        )
      case "overdue":
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Deployments flagged overdue ({deploymentsOverdueList.length} records).
            </p>
            {deploymentRows(deploymentsOverdueList)}
          </div>
        )
      default:
        return null
    }
  }

  if (detail.report === "items-by-person") {
  switch (detail.key) {
    case "persons":
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Accountable persons who appear in the filtered inventory with at least one assigned item.
          </p>
          <ScrollTable>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-center">Inventory lines</TableHead>
                  <TableHead className="text-center">Units</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemsByPerson.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No persons in view
                    </TableCell>
                  </TableRow>
                ) : (
                  itemsByPerson.map((g) => {
                    const units = g.items.reduce((s, i) => s + i.quantity, 0)
                    return (
                      <TableRow key={g.person.id}>
                        <TableCell className="font-medium">{g.person.name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {g.person.department ?? "—"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{g.items.length}</TableCell>
                        <TableCell className="text-center tabular-nums">{units}</TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </ScrollTable>
        </div>
      )
    case "entries":
      return (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Item entries</strong> counts each inventory line listed in the
            table below (one row per item held by a person). With{" "}
            <span className="font-semibold text-foreground">{itemsByPerson.length}</span> accountable{" "}
            {itemsByPerson.length === 1 ? "person" : "persons"}, that yields{" "}
            <span className="font-semibold text-foreground">
              {itemsByPerson.reduce((s, g) => s + g.items.length, 0)}
            </span>{" "}
            lines total.
          </p>
        </div>
      )
    case "units":
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Sum of quantities for all items grouped under each accountable person.
          </p>
          <ScrollTable>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Accountable person</TableHead>
                  <TableHead className="text-right">Total units</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemsByPerson.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                      No data
                    </TableCell>
                  </TableRow>
                ) : (
                  itemsByPerson.map((g) => {
                    const units = g.items.reduce((s, i) => s + i.quantity, 0)
                    return (
                      <TableRow key={g.person.id}>
                        <TableCell className="font-medium">{g.person.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{units}</TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </ScrollTable>
        </div>
      )
    case "value":
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Total value (unit value × quantity) of inventory assigned to each person.
          </p>
          <ScrollTable>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Accountable person</TableHead>
                  <TableHead className="text-right">Value (PHP)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemsByPerson.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                      No data
                    </TableCell>
                  </TableRow>
                ) : (
                  itemsByPerson.map((g) => {
                    const v = g.items.reduce((s, i) => s + (i.unitValue ?? 0) * i.quantity, 0)
                    return (
                      <TableRow key={g.person.id}>
                        <TableCell className="font-medium">{g.person.name}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          ₱{v.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </ScrollTable>
        </div>
      )
    default:
      return null
  }
  }

  return null
}

export function ReportsStatDetailDialog({
  open,
  onOpenChange,
  detail,
  data,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  detail: StatDetailState | null
  data: ReportsStatDetailData
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] min-w-0 w-full max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-x-hidden overflow-y-auto sm:max-w-2xl">
        {detail ? (
          <>
            <DialogHeader className="min-w-0 shrink-0 space-y-2 pr-8">
              <DialogTitle className="break-words">{dialogTitle(detail)}</DialogTitle>
              <DialogDescription>
                Numbers match the classification, status, and date filters used for this generated report.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 min-w-0 flex-1">
              <DetailBody detail={detail} data={data} />
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
