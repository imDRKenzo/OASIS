import {
  DetailPageLoadingSkeleton,
  RouteLoadingShell,
} from "@/components/layout/route-loading-skeletons"

export default function InventoryDetailLoading() {
  return (
    <RouteLoadingShell label="Loading item">
      <DetailPageLoadingSkeleton />
    </RouteLoadingShell>
  )
}
