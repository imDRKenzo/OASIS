import {
  RouteLoadingShell,
  TablePageLoadingSkeleton,
} from "@/components/layout/route-loading-skeletons"

export default function InventoryLoading() {
  return (
    <RouteLoadingShell label="Loading inventory">
      <TablePageLoadingSkeleton
        toolbarActions={3}
        filterSlots={3}
        cols={8}
        rows={8}
      />
    </RouteLoadingShell>
  )
}
